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
-- info, stats, alloc {node}, dealloc {node}, classes, summary, from_planner {...}.
-- load_xml and from_planner also reply with `summary`: passives, skills and items by name,
-- which the build lab keeps with each version to compare versions without the engine.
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
	"MovementSpeedMod", "BlockChance", "SpellSuppressionChance", "TotalEHP",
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

-- Passives, skills and items by name, for comparing two versions of a build.
local SKIP_NODE_TYPES = { ClassStart = true, AscendClassStart = true }

local function summary()
	local spec = build.spec
	local passives = { }
	for id, node in pairs(spec.allocNodes) do
		if not SKIP_NODE_TYPES[node.type] then
			passives[#passives + 1] = {
				id = id,
				name = node.dn or tostring(id),
				kind = node.type or "Normal",
				ascendancy = node.ascendancyName,
				weaponSet = (node.allocMode and node.allocMode ~= 0) and node.allocMode or nil,
			}
		end
	end
	table.sort(passives, function(a, b) return a.id < b.id end)

	local skills = { }
	local groups = build.skillsTab and build.skillsTab.socketGroupList or { }
	for index, group in ipairs(groups) do
		local gems = { }
		for _, gem in ipairs(group.gemList or { }) do
			local data = gem.gemData
			gems[#gems + 1] = {
				name = (data and data.name) or gem.nameSpec or "?",
				id = data and data.gameId or nil,
				support = (data and data.grantedEffect and data.grantedEffect.support) and true or false,
				level = gem.level,
				quality = gem.quality,
				enabled = gem.enabled ~= false,
				known = data ~= nil,
			}
		end
		skills[#skills + 1] = {
			label = group.label,
			enabled = group.enabled ~= false,
			main = index == build.mainSocketGroup,
			gems = gems,
		}
	end

	local items = { }
	local itemsTab = build.itemsTab
	if itemsTab then
		for _, slot in ipairs(itemsTab.orderedSlots or { }) do
			local item = slot.selItemId and slot.selItemId ~= 0 and itemsTab.items[slot.selItemId]
			if item then
				local unsupported = 0
				for _, list in ipairs({ item.enchantModLines, item.runeModLines, item.implicitModLines, item.explicitModLines }) do
					for _, line in ipairs(list or { }) do
						if line.extra then
							unsupported = unsupported + 1
						end
					end
				end
				items[#items + 1] = {
					slot = slot.slotName,
					name = item.name,
					rarity = item.rarity,
					unsupported = unsupported > 0 and unsupported or nil,
				}
			end
		end
	end
	return { passives = passives, skills = skills, items = items }
end

local function withSummary(reply)
	reply.summary = summary()
	return reply
end

-- A Build Planner (.build) file, already read by the app, turned into a PoB build. The
-- app picks what applies at one level; `passives` are the file's ids (PoB's `stringId`),
-- `ascendancy` the file's id such as "Warrior1" (PoB's `internalId`) or a name.
local function fromPlanner(req)
	newBuild(nil, req.name)
	local spec = build.spec
	local tree = spec.tree

	local classId, ascendClassId = 0, 0
	local asc = req.ascendancy
	if type(asc) == "string" and asc ~= "" then
		local entry = (tree.internalAscendNameMap and tree.internalAscendNameMap[asc]) or tree.ascendNameMap[asc]
		if entry then
			classId, ascendClassId = entry.classId, entry.ascendClassId
		elseif tree.classNameMap[asc] then
			classId = tree.classNameMap[asc]
		else
			error("Path of Building does not know the ascendancy " .. asc .. ".", 0)
		end
	end

	local byString = { }
	for id, node in pairs(spec.nodes) do
		if node.iname then
			byString[node.iname] = id
		end
	end
	local hashList, weaponSets, missingPassives = { }, { }, { }
	for _, passive in ipairs(req.passives or { }) do
		local id = byString[passive.id]
		if id then
			hashList[#hashList + 1] = id
			if passive.weaponSet == 1 or passive.weaponSet == 2 then
				weaponSets[id] = passive.weaponSet
			end
		else
			missingPassives[#missingPassives + 1] = passive.id
		end
	end
	spec:ImportFromNodeList(nil, classId, ascendClassId, 0, hashList, weaponSets, { }, { })
	spec:AddUndoState()
	-- PoB drops passives that do not connect to the class start (a file that skips
	-- points, or a tree that changed since the guide was written).
	local unreachedPassives = { }
	for _, id in ipairs(hashList) do
		if not spec.allocNodes[id] then
			local node = spec.nodes[id]
			unreachedPassives[#unreachedPassives + 1] = node and node.dn or tostring(id)
		end
	end

	local level = tonumber(req.level)
	if level then
		level = math.max(1, math.min(100, math.floor(level)))
		build.characterLevel = level
		build.characterLevelAutoMode = false
		if build.controls and build.controls.characterLevel then
			build.controls.characterLevel:SetText(level)
		end
	end

	local skillsTab = build.skillsTab
	local missingGems = { }
	local function gemNode(gameId)
		local variants = build.data.gemsByGameId[gameId]
		local gemData
		for _, variant in pairs(variants or { }) do
			gemData = variant
			break
		end
		if not gemData then
			missingGems[#missingGems + 1] = gameId
			return nil
		end
		return { elem = "Gem", attrib = {
			gemId = gameId,
			level = tostring(skillsTab:ProcessGemLevel(gemData) or 20),
			quality = "0",
			enabled = "true",
		} }
	end
	for _, skill in ipairs(req.skills or { }) do
		local node = { elem = "Skill", attrib = { enabled = "true" } }
		local active = gemNode(skill.id)
		if active then
			node[#node + 1] = active
			for _, support in ipairs(skill.supports or { }) do
				local supportNode = gemNode(support)
				if supportNode then
					node[#node + 1] = supportNode
				end
			end
			skillsTab:LoadSkill(node, skillsTab.activeSkillSetId)
		end
	end
	skillsTab:SetActiveSkillSet(skillsTab.activeSkillSetId)
	build.mainSocketGroup = 1
	recalc()

	local reply = info()
	reply.missingPassives = missingPassives
	reply.missingGems = missingGems
	reply.unreachedPassives = unreachedPassives
	return withSummary(reply)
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
	return withSummary(info())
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

function handlers.summary()
	return summary()
end

handlers.from_planner = fromPlanner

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
