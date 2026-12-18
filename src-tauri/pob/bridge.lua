-- OpenExile bridge to Path of Building (PoE2), run headless by luajit.exe.
--
-- OpenExile starts this script with the working folder set to PoB's `src` folder. It sets
-- up PoB the same way PoB's own HeadlessWrapper.lua does, then reads one JSON request per
-- line on stdin and writes one JSON reply per line on stdout:
--
--   request  {"id": 1, "cmd": "stats"}
--   reply    {"id": 1, "ok": true, ...}   or   {"id": 1, "ok": false, "error": "..."}
--
-- Everything PoB itself prints goes to stderr, so stdout carries only replies. The first
-- line on stdout is {"id": 0, "ok": true, "ready": true, "version": "..."} once PoB has
-- loaded, or {"id": 0, "ok": false, "error": "..."} if it could not.
--
-- Commands: ping, new_build {class?, ascendancy? (an id from "classes")}, load_xml {xml, name?}, save_xml,
-- info, stats, alloc {node}, dealloc {node}, classes.
--
-- This script uses PoB internals (build.spec, build.calcsTab.mainOutput). A PoB update can
-- change them; OpenExile runs a self-test on every new PoB copy before it switches to it.

local protocolOut = io.stdout
local protocolIn = io.stdin

-- PoB prints progress with print and ConPrintf; keep stdout for replies only.
function print(...)
	local parts = { }
	for i = 1, select("#", ...) do
		parts[#parts + 1] = tostring((select(i, ...)))
	end
	io.stderr:write(table.concat(parts, "\t"), "\n")
end

local json = require("dkjson")

local function send(reply)
	protocolOut:write(json.encode(reply), "\n")
	protocolOut:flush()
end

-- Start-up, as in PoB's HeadlessWrapper.lua (which ends by waiting for a key, so it is
-- not used directly).
dofile("_SimpleGraphic.def.lua")

function GetVirtualScreenSize()
	return 1920, 1080
end

__callbackTable__ = { }

function runCallback(name, ...)
	if __callbackTable__[name] then
		return __callbackTable__[name](...)
	elseif __mainObject__ and __mainObject__[name] then
		return __mainObject__[name](__mainObject__, ...)
	end
end

local plainRequire = require
function require(name)
	-- PoB's web features use lcurl; the engine never goes online.
	if name == "lcurl.safe" then
		return
	end
	return plainRequire(name)
end

local started, startError = pcall(function()
	dofile("Launch.lua")
	__mainObject__.continuousIntegrationMode = false
	runCallback("OnInit")
	runCallback("OnFrame")
end)

local function pobVersion()
	local launch = __mainObject__
	return launch and launch.versionNumber or "?"
end

if not started then
	send({ id = 0, ok = false, error = "Path of Building did not start: " .. tostring(startError) })
	return
end
if __mainObject__.promptMsg then
	send({ id = 0, ok = false, error = "Path of Building did not start: " .. tostring(__mainObject__.promptMsg) })
	return
end

local main = __mainObject__.main
local build

local function frame()
	runCallback("OnFrame")
	build = main.modes["BUILD"]
end

local function newBuild(xmlText, name)
	if GlobalCache and GlobalCache.cachedData then
		wipeGlobalCache()
	end
	main:SetMode("BUILD", false, name or "", xmlText)
	frame()
	if not build or not build.spec then
		error("Path of Building did not open the build.", 0)
	end
end

local function recalc()
	build.buildFlag = true
	frame()
end

-- Stats the app shows. Missing values stay out of the reply.
local STAT_KEYS = {
	"Life", "EnergyShield", "Mana", "Spirit", "Armour", "Evasion",
	"FireResist", "ColdResist", "LightningResist", "ChaosResist",
	"TotalDPS", "CombinedDPS", "FullDPS", "Str", "Dex", "Int",
	"MovementSpeedMod", "BlockChance", "SpellSuppressionChance",
}

local function stats()
	local out = build.calcsTab and build.calcsTab.mainOutput or { }
	local values = { }
	for _, key in ipairs(STAT_KEYS) do
		local value = out[key]
		if type(value) == "number" and value == value and value ~= math.huge and value ~= -math.huge then
			values[key] = value
		end
	end
	return values
end

local function info()
	local spec = build.spec
	local used, ascUsed = spec:CountAllocNodes()
	local nodes = { }
	for id in pairs(spec.allocNodes) do
		nodes[#nodes + 1] = id
	end
	table.sort(nodes)
	return {
		version = pobVersion(),
		treeVersion = spec.treeVersion,
		class = spec.curClassName,
		ascendancy = spec.curAscendClassId ~= 0 and spec.curAscendClassName or nil,
		level = build.characterLevel,
		pointsUsed = used,
		ascendancyPointsUsed = ascUsed,
		nodes = nodes,
		stats = stats(),
	}
end

local function findNode(id)
	local node = build.spec.nodes[tonumber(id)]
	if not node then
		error("There is no passive with id " .. tostring(id) .. " on this tree.", 0)
	end
	return node
end

local function selectClass(className, ascendancyName)
	local spec = build.spec
	if className then
		local classId = spec.tree.classNameMap[className]
		if not classId then
			error("Unknown class: " .. tostring(className), 0)
		end
		spec:SelectClass(classId)
	end
	if ascendancyName then
		local entry = spec.tree.ascendNameMap[ascendancyName]
		if not entry or entry.class.name ~= spec.curClassName then
			error("Unknown ascendancy for " .. tostring(spec.curClassName) .. ": " .. tostring(ascendancyName), 0)
		end
		spec:SelectAscendClass(entry.ascendClassId)
	end
	spec:AddUndoState()
end

local handlers = { }

function handlers.ping()
	return { version = pobVersion() }
end

function handlers.new_build(req)
	newBuild(nil, req.name)
	if req.class or req.ascendancy then
		selectClass(req.class, req.ascendancy)
	end
	recalc()
	return info()
end

function handlers.load_xml(req)
	if type(req.xml) ~= "string" or req.xml == "" then
		error("No build text was given.", 0)
	end
	newBuild(req.xml, req.name)
	recalc()
	return info()
end

function handlers.save_xml()
	return { xml = build:SaveDB("code") }
end

function handlers.info()
	return info()
end

function handlers.stats()
	return { stats = stats() }
end

function handlers.alloc(req)
	local node = findNode(req.node)
	if node.alloc then
		return info()
	end
	if not node.path then
		error("That passive cannot be reached from the allocated tree.", 0)
	end
	build.spec:AllocNode(node)
	build.spec:AddUndoState()
	recalc()
	return info()
end

function handlers.dealloc(req)
	local node = findNode(req.node)
	if node.alloc then
		build.spec:DeallocNode(node)
		build.spec:AddUndoState()
		recalc()
	end
	return info()
end

function handlers.classes()
	local list = { }
	for _, class in pairs(build.spec.tree.classes) do
		local ascendancies = { }
		for id, asc in pairs(class.classes) do
			if id ~= 0 and asc.name then
				ascendancies[#ascendancies + 1] = { id = asc.id or asc.name, name = asc.name }
			end
		end
		table.sort(ascendancies, function(a, b) return a.name < b.name end)
		list[#list + 1] = { name = class.name, ascendancies = ascendancies }
	end
	table.sort(list, function(a, b) return a.name < b.name end)
	return { classes = list }
end

local ok, err = pcall(newBuild)
if not ok then
	send({ id = 0, ok = false, error = "Path of Building did not open a blank build: " .. tostring(err) })
	return
end
send({ id = 0, ok = true, ready = true, version = pobVersion() })

for line in protocolIn:lines() do
	if line:match("%S") then
		local req, _, decodeError = json.decode(line)
		local id = type(req) == "table" and req.id or nil
		if type(req) ~= "table" then
			send({ id = id, ok = false, error = "Bad request: " .. tostring(decodeError) })
		elseif req.cmd == "quit" then
			send({ id = id, ok = true })
			break
		else
			local handler = handlers[req.cmd]
			if not handler then
				send({ id = id, ok = false, error = "Unknown command: " .. tostring(req.cmd) })
			else
				local done, result = pcall(handler, req)
				if done then
					result.id = id
					result.ok = true
					send(result)
				else
					send({ id = id, ok = false, error = tostring(result) })
				end
			end
		end
	end
end
