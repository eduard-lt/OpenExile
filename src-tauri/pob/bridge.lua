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
-- info, stats, alloc {node}, dealloc {node}, classes, summary, from_planner {...},
-- explore_passives {goal, points?, depth?, seconds?}, explore_supports {goal, seconds?},
-- apply_support {group, slot, gemId}, explore_ascendancy {goal}, explore_respec {goal, points?},
-- set_level {level}, set_main {group}, remove_gem {group, slot}, list_supports {group},
-- add_support {group, gemId}. Edits change the open build; save_xml stores it.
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
				artId = data and data.id or nil,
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
	-- AI plans use display names. Resolve only active gems, without guessing variants.
	local skills = req.skills or { }
	for _, name in ipairs(req.activeNames or { }) do
		local id
		for _, gem in pairs(build.data.gems) do
			if gem.name and gem.name:lower() == name:lower() and gem.gameId and gem.grantedEffect and not gem.grantedEffect.support then
				if id and id ~= gem.gameId then error("Ambiguous active gem: " .. name, 0) end
				id = gem.gameId
			end
		end
		if not id then error("Unknown active gem: " .. name, 0) end
		skills[#skills + 1] = { id = id }
	end
	for _, skill in ipairs(skills) do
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

-- ---- Explorer ----
--
-- Tries changes with PoB's own "what if" calculator (the one behind its passive power
-- heatmap and the gem list sorted by DPS), which reuses the loaded build and is much
-- faster than a full recalculation. A goal is a stat to raise plus limits to keep:
--   { stat = "CombinedDPS", limits = { { stat = "Life", min = 3000 }, ... } }

local GOAL_STATS = {
	CombinedDPS = true, FullDPS = true, TotalEHP = true, Life = true, EnergyShield = true,
	Mana = true, Armour = true, Evasion = true, MovementSpeedMod = true, BlockChance = true,
	FireResist = true, ColdResist = true, LightningResist = true, ChaosResist = true,
	Spirit = true, Str = true, Dex = true, Int = true,
}

local function readStat(output, stat)
	local value = output[stat]
	if stat == "CombinedDPS" and output.Minion and (not value or value == 0) then
		value = output.Minion.CombinedDPS
	end
	if type(value) ~= "number" or value ~= value or value == math.huge or value == -math.huge then
		return 0
	end
	return value
end

local function checkGoal(goal)
	if type(goal) ~= "table" or not GOAL_STATS[goal.stat] then
		error("Pick what to improve.", 0)
	end
	for _, limit in ipairs(goal.limits or { }) do
		if not GOAL_STATS[limit.stat] or type(limit.min) ~= "number" then
			error("A limit is not understood: " .. tostring(limit.stat), 0)
		end
	end
	return goal
end

-- The goal's value and the limits this output breaks (by stat name).
local function judge(output, goal)
	local broken = { }
	for _, limit in ipairs(goal.limits or { }) do
		if readStat(output, limit.stat) + 1e-6 < limit.min then
			broken[#broken + 1] = limit.stat
		end
	end
	return readStat(output, goal.stat), broken
end

-- Ranks a candidate: first those that keep (or do not worsen) the limits, then by gain.
local function better(a, b)
	if (#a.broken == 0) ~= (#b.broken == 0) then
		return #a.broken == 0
	end
	return a.perPoint > b.perPoint
end

local function calculator(goal)
	local calcFunc, base = build.calcsTab:GetMiscCalculator()
	local useFull = goal.stat == "FullDPS"
	local needsEHP = goal.stat == "TotalEHP"
	for _, limit in ipairs(goal.limits or { }) do
		if limit.stat == "TotalEHP" then
			needsEHP = true
		end
	end
	return function(override, fast)
		return calcFunc(override, useFull, fast, not needsEHP)
	end, base, needsEHP
end

local function nodeName(node)
	return node.dn or tostring(node.id)
end

-- PoB keeps a path from the passive back to the tree; the app shows it from the tree out.
local function pathNames(path)
	local names = { }
	for i = #path, 1, -1 do
		names[#names + 1] = nodeName(path[i])
	end
	return names
end

-- Best next passives, picked one path at a time ("greedy"): each round scores every
-- reachable passive up to `depth` points away (the whole path counts), keeps the best gain
-- per point, allocates it, and goes again until `points` are spent. The open build is put
-- back afterwards; the reply carries the planned build as XML so the app can save it.
-- One greedy run: each round scores every reachable passive up to `depth` points away
-- (the whole path counts), allocates the best gain per point, and goes again until `points`
-- are spent. `ascendancy` = true looks only at the current ascendancy's passives.
local function greedy(goal, points, depth, deadline, ascendancy, stats)
	local spec = build.spec
	local plan, spent, firstRound = { }, 0, nil
	while spent < points do
		local calc, base = calculator(goal)
		local baseValue, baseBroken = judge(base, goal)
		local left = points - spent
		local candidates = { }
		for _, node in pairs(spec.nodes) do
			local fits
			if ascendancy then
				fits = node.ascendancyName ~= nil and node.ascendancyName == spec.curAscendClassName
					and node.type ~= "AscendClassStart"
			else
				fits = not node.ascendancyName
			end
			if fits and not node.alloc and node.path and node.modKey ~= "" and node.type ~= "Mastery"
				and #node.path <= math.min(depth, left) then
				local add = { }
				for _, pathNode in ipairs(node.path) do
					add[pathNode] = true
				end
				local output = calc({ addNodes = add })
				stats.tried = stats.tried + 1
				local value, broken = judge(output, goal)
				local cost = #node.path
				candidates[#candidates + 1] = {
					node = node, cost = cost, value = value, broken = broken,
					gain = value - baseValue, perPoint = (value - baseValue) / cost,
				}
				if os.clock() > deadline then
					stats.timedOut = true
					break
				end
			end
		end
		table.sort(candidates, better)
		if not firstRound then
			firstRound = { }
			for i = 1, math.min(15, #candidates) do
				local c = candidates[i]
				firstRound[#firstRound + 1] = {
					id = c.node.id, name = nodeName(c.node), kind = c.node.type, path = pathNames(c.node.path),
					cost = c.cost, value = c.value, gain = c.gain, perPoint = c.perPoint, broken = c.broken,
				}
			end
		end
		local best = candidates[1]
		-- Stop when nothing helps, or when the best only breaks a limit the build kept.
		if not best or best.gain <= 0 or (#best.broken > 0 and #baseBroken == 0) or stats.timedOut then
			break
		end
		local names = pathNames(best.node.path)
		spec:AllocNode(best.node)
		spec:AddUndoState()
		recalc()
		spent = spent + best.cost
		plan[#plan + 1] = {
			id = best.node.id, name = nodeName(best.node), path = names, cost = best.cost,
			gain = best.gain, value = judge(build.calcsTab.mainOutput, goal), broken = best.broken,
		}
	end
	return plan, spent, firstRound or { }
end

local function exploreRequest(req, defaultPoints, maxPoints)
	return checkGoal(req.goal),
		math.max(1, math.min(maxPoints, math.floor(tonumber(req.points) or defaultPoints))),
		math.max(1, math.min(6, math.floor(tonumber(req.depth) or 3))),
		os.clock() + math.max(2, math.min(300, tonumber(req.seconds) or 60))
end

-- Puts the planned build in the reply and the open build back as it was.
local function finishPlan(reply, changed, original)
	if changed then
		reply.result = withSummary(info())
		reply.result.xml = build:SaveDB("code")
		newBuild(original)
		recalc()
	end
	return reply
end

-- Best next passives. The open build is put back afterwards; the reply carries the planned
-- build as XML so the app can save it.
local function explorePassives(req)
	local goal, points, depth, deadline = exploreRequest(req, 5, 40)
	local original = build:SaveDB("code")
	local startValue = judge(build.calcsTab.mainOutput, goal)
	local stats = { tried = 0, timedOut = false }
	local plan, spent, firstRound = greedy(goal, points, depth, deadline, false, stats)
	local reply = { goal = goal.stat, start = startValue, plan = plan, firstRound = firstRound,
		pointsSpent = spent, tried = stats.tried, timedOut = stats.timedOut }
	return finishPlan(reply, #plan > 0, original)
end

-- Best ascendancy passives for the points the ascendancy has left (8 in all by default).
local function exploreAscendancy(req)
	local spec = build.spec
	if not spec.curAscendClassName or spec.curAscendClassId == 0 then
		error("Pick an ascendancy for this build first (in Path of Building).", 0)
	end
	local _, ascUsed = spec:CountAllocNodes()
	local goal, points, depth, deadline = exploreRequest(req, math.max(0, 8 - (ascUsed or 0)), 8)
	local original = build:SaveDB("code")
	local startValue = judge(build.calcsTab.mainOutput, goal)
	local stats = { tried = 0, timedOut = false }
	local plan, spent, firstRound = greedy(goal, points, math.max(depth, 4), deadline, true, stats)
	local reply = { goal = goal.stat, start = startValue, plan = plan, firstRound = firstRound,
		pointsSpent = spent, tried = stats.tried, timedOut = stats.timedOut, ascendancy = spec.curAscendClassName }
	return finishPlan(reply, #plan > 0, original)
end

-- Moves points already spent: takes back the passives that give the least for the goal
-- (a passive and everything that hangs on it), then spends the freed points with the greedy
-- plan. Kept only if the end result beats the start.
local function exploreRespec(req)
	local goal, points, depth, deadline = exploreRequest(req, 5, 30)
	local spec = build.spec
	local original = build:SaveDB("code")
	local startValue, startBroken = judge(build.calcsTab.mainOutput, goal)
	local stats = { tried = 0, timedOut = false }
	local removed, freed = { }, 0
	while freed < points and not stats.timedOut do
		local calc, base = calculator(goal)
		local baseValue = judge(base, goal)
		local best
		for _, node in pairs(spec.allocNodes) do
			if not node.ascendancyName and node.type ~= "ClassStart" and node.type ~= "AscendClassStart"
				and node.depends and #node.depends >= 1 and #node.depends <= math.min(depth, points - freed) then
				local remove = { }
				for _, dep in ipairs(node.depends) do
					remove[dep] = true
				end
				local output = calc({ removeNodes = remove })
				stats.tried = stats.tried + 1
				local value, broken = judge(output, goal)
				local lossPerPoint = (baseValue - value) / #node.depends
				local keepsLimits = #broken == 0 or #startBroken > 0
				if keepsLimits and (not best or lossPerPoint < best.lossPerPoint) then
					best = { node = node, lossPerPoint = lossPerPoint, loss = baseValue - value, cost = #node.depends }
				end
				if os.clock() > deadline then
					stats.timedOut = true
					break
				end
			end
		end
		if not best then
			break
		end
		local names = { }
		for _, dep in ipairs(best.node.depends) do
			names[#names + 1] = nodeName(dep)
		end
		removed[#removed + 1] = { id = best.node.id, name = nodeName(best.node), passives = names, cost = best.cost, loss = best.loss }
		spec:DeallocNode(best.node)
		spec:AddUndoState()
		recalc()
		freed = freed + best.cost
	end
	local plan, spent = { }, 0
	if freed > 0 then
		plan, spent = greedy(goal, freed, depth, deadline, false, stats)
	end
	local endValue, endBroken = judge(build.calcsTab.mainOutput, goal)
	local improved = endValue > startValue + 1e-6 and (#endBroken == 0 or #startBroken > 0)
	local reply = { goal = goal.stat, start = startValue, finish = endValue, removed = improved and removed or { },
		plan = improved and plan or { }, pointsFreed = freed, pointsSpent = spent, improved = improved,
		tried = stats.tried, timedOut = stats.timedOut }
	if improved then
		return finishPlan(reply, true, original)
	end
	newBuild(original)
	recalc()
	return reply
end

-- ---- Editing (build lab step 2): small changes to the open build ----

local function groupAt(index)
	local group = build.skillsTab.socketGroupList[tonumber(index) or 0]
	if not group then
		error("That skill is no longer in the build.", 0)
	end
	return group
end

local function edited()
	recalc()
	return withSummary(info())
end

local function setLevel(req)
	local level = math.max(1, math.min(100, math.floor(tonumber(req.level) or 0)))
	build.characterLevel = level
	build.characterLevelAutoMode = false
	if build.controls and build.controls.characterLevel then
		build.controls.characterLevel:SetText(level)
	end
	return edited()
end

local function setMain(req)
	groupAt(req.group)
	build.mainSocketGroup = tonumber(req.group)
	return edited()
end

local function removeGem(req)
	local group = groupAt(req.group)
	local slot = tonumber(req.slot) or 0
	if not group.gemList[slot] then
		error("That gem is no longer in the skill.", 0)
	end
	table.remove(group.gemList, slot)
	build.skillsTab:ProcessSocketGroup(group)
	return edited()
end

local function gemFamilies(gemData)
	local effect = gemData and gemData.grantedEffect
	local family = (effect and effect.gemFamily) or (gemData and gemData.gemFamily)
	if type(family) == "string" then
		return { family }
	end
	return type(family) == "table" and family or { }
end

-- Supports that fit a skill group's active gem, without one of a family already there.
local function fittingSupports(group)
	local active = group.displaySkillList and group.displaySkillList[1]
	if not active then
		return { }
	end
	local taken, have = { }, { }
	for _, gem in ipairs(group.gemList) do
		if gem.gemData then
			have[gem.gemData.id] = true
			for _, f in ipairs(gemFamilies(gem.gemData)) do
				taken[f] = true
			end
		end
	end
	local list = { }
	for gemId, gemData in pairs(build.data.gems) do
		local effect = gemData.grantedEffect
		if effect and effect.support and not effect.legacy and not effect.fromItem and not have[gemId]
			and calcLib.canGrantedEffectSupportActiveSkill(effect, active) then
			local clash = false
			for _, f in ipairs(gemFamilies(gemData)) do
				if taken[f] then
					clash = true
				end
			end
			if not clash then
				list[#list + 1] = { id = gemId, name = gemData.name, lineage = effect.isLineage and true or nil }
			end
		end
	end
	table.sort(list, function(a, b) return a.name < b.name end)
	return list
end

-- Passives whose name contains the text, with how many points they cost from the tree
-- as it is. Notables and keystones first.
local function searchPassives(req)
	local text = type(req.text) == "string" and req.text:lower() or ""
	if #text < 2 then
		return { passives = { } }
	end
	local list = { }
	for id, node in pairs(build.spec.nodes) do
		local name = node.dn
		if name and not node.ascendancyName and node.type ~= "ClassStart" and node.type ~= "Mastery"
			and name:lower():find(text, 1, true) then
			list[#list + 1] = {
				id = id, name = name, kind = node.type, allocated = node.alloc and true or false,
				cost = (not node.alloc and node.path) and #node.path or nil,
				stats = node.sd,
			}
		end
	end
	local rank = { Keystone = 0, Notable = 1 }
	table.sort(list, function(a, b)
		local ra, rb = rank[a.kind] or 2, rank[b.kind] or 2
		if ra ~= rb then
			return ra < rb
		end
		if (a.cost or 999) ~= (b.cost or 999) then
			return (a.cost or 999) < (b.cost or 999)
		end
		return a.name < b.name
	end)
	local top = { }
	for i = 1, math.min(25, #list) do
		top[i] = list[i]
	end
	return { passives = top }
end

local function listSupports(req)
	return { supports = fittingSupports(groupAt(req.group)) }
end

local function addSupport(req)
	local group = groupAt(req.group)
	local gemData = build.data.gems[req.gemId]
	if not gemData or not gemData.grantedEffect or not gemData.grantedEffect.support then
		error("That support gem is not in Path of Building's data.", 0)
	end
	group.gemList[#group.gemList + 1] = {
		nameSpec = gemData.name, gemId = gemData.id, skillId = gemData.grantedEffectId, gemData = gemData,
		level = build.skillsTab:ProcessGemLevel(gemData) or 1, quality = 0, enabled = true,
		enableGlobal1 = true, enableGlobal2 = true, count = 1, corruptLevel = 0, corrupted = false,
		statSet = { }, statSetCalcs = { },
	}
	build.skillsTab:ProcessSocketGroup(group)
	return edited()
end

local function mainGroup()
	local groups = build.skillsTab.socketGroupList
	local group = groups[build.mainSocketGroup] or groups[1]
	if not group then
		error("This build has no skills.", 0)
	end
	return group, build.mainSocketGroup
end

-- Every support gem that can support the main skill, tried in each support slot of the
-- main skill in turn. Nothing is kept; the best swaps are listed.
local function exploreSupports(req)
	local goal = checkGoal(req.goal)
	local deadline = os.clock() + math.max(2, math.min(300, tonumber(req.seconds) or 60))
	local group, groupIndex = mainGroup()
	local active = group.displaySkillList and group.displaySkillList[1]
	if not active then
		error("The main skill has no active gem Path of Building can use.", 0)
	end
	local calc, base = calculator(goal)
	local fast = { nodeAlloc = true, requirementsItems = true, requirementsGems = true, skipEHP = goal.stat ~= "TotalEHP" }
	local baseValue = judge(base, goal)
	local skillsTab = build.skillsTab
	local inGroup = { }
	for _, gem in ipairs(group.gemList) do
		if gem.gemData then
			inGroup[gem.gemData.id] = true
		end
	end
	local supports = { }
	for gemId, gemData in pairs(build.data.gems) do
		local effect = gemData.grantedEffect
		if effect and effect.support and not effect.legacy and not effect.fromItem and not inGroup[gemId]
			and calcLib.canGrantedEffectSupportActiveSkill(effect, active) then
			supports[#supports + 1] = gemData
		end
	end
	local results, tried, timedOut = { }, 0, false
	-- The game allows one support of each family per skill (gemFamily in PoB's data).
	local function families(gemData)
		local effect = gemData and gemData.grantedEffect
		local family = (effect and effect.gemFamily) or (gemData and gemData.gemFamily)
		if type(family) == "string" then
			return { family }
		end
		return type(family) == "table" and family or { }
	end
	local function clashes(gemData, slot)
		for otherSlot, other in ipairs(group.gemList) do
			if otherSlot ~= slot and other.gemData then
				for _, a in ipairs(families(gemData)) do
					for _, b in ipairs(families(other.gemData)) do
						if a == b then
							return true
						end
					end
				end
			end
		end
		return false
	end
	for slot, gem in ipairs(group.gemList) do
		if gem.gemData and gem.gemData.grantedEffect and gem.gemData.grantedEffect.support and gem.enabled ~= false then
			local old = { gemData = gem.gemData, level = gem.level, gemId = gem.gemId, skillId = gem.skillId, nameSpec = gem.nameSpec }
			for _, gemData in ipairs(supports) do
				if clashes(gemData, slot) then
					goto continue
				end
				gem.gemData = gemData
				gem.gemId = gemData.id
				gem.skillId = gemData.grantedEffectId
				gem.nameSpec = gemData.name
				gem.level = skillsTab:ProcessGemLevel(gemData) or 1
				local ok, output = pcall(calc, nil, fast)
				tried = tried + 1
				if ok then
					local value, broken = judge(output, goal)
					results[#results + 1] = {
						group = groupIndex, slot = slot, from = old.gemData.name, to = gemData.name, gemId = gemData.id,
						value = value, gain = value - baseValue, perPoint = value - baseValue, broken = broken,
						lineage = gemData.grantedEffect.isLineage and true or nil,
					}
				end
				if os.clock() > deadline then
					timedOut = true
					break
				end
				::continue::
			end
			for k, v in pairs(old) do
				gem[k] = v
			end
			if timedOut then
				break
			end
		end
	end
	recalc()
	table.sort(results, better)
	local top = { }
	for i = 1, math.min(20, #results) do
		top[i] = results[i]
	end
	return { goal = goal.stat, start = baseValue, skill = active.activeEffect and active.activeEffect.grantedEffect.name or nil,
		swaps = top, tried = tried, timedOut = timedOut }
end

local function applySupport(req)
	local group = build.skillsTab.socketGroupList[tonumber(req.group) or 0]
	local gem = group and group.gemList[tonumber(req.slot) or 0]
	local gemData = build.data.gems[req.gemId]
	if not gemData then
		for _, variant in pairs(build.data.gemsByGameId[req.gemId] or { }) do
			gemData = variant
			break
		end
	end
	if not gem or not gemData then
		error("That gem change no longer fits this build.", 0)
	end
	gem.gemData = gemData
	gem.gemId = gemData.id
	gem.skillId = gemData.grantedEffectId
	gem.nameSpec = gemData.name
	gem.level = build.skillsTab:ProcessGemLevel(gemData) or 1
	build.skillsTab:ProcessSocketGroup(group)
	recalc()
	local reply = withSummary(info())
	reply.xml = build:SaveDB("code")
	return reply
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
	return withSummary(info())
end

function handlers.dealloc(req)
	local node = findNode(req.node)
	if node.alloc then
		build.spec:DeallocNode(node)
		build.spec:AddUndoState()
		recalc()
	end
	return withSummary(info())
end

function handlers.summary()
	return summary()
end

handlers.from_planner = fromPlanner
handlers.explore_passives = explorePassives
handlers.explore_supports = exploreSupports
handlers.apply_support = applySupport
handlers.explore_ascendancy = exploreAscendancy
handlers.explore_respec = exploreRespec
handlers.set_level = setLevel
handlers.set_main = setMain
handlers.remove_gem = removeGem
handlers.list_supports = listSupports
handlers.search_passives = searchPassives
handlers.add_support = addSupport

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

-- Each draft owns its XML. A failed operation or another caller using the
-- shared engine cannot change what the next edit or save starts from.
local function characterCatalog()
	local gems, bases, nodes = {}, {}, {}
	for id, gem in pairs(build.data.gems) do
		if gem.gameId and gem.name and gem.grantedEffect and not gem.grantedEffect.support then
			gems[#gems+1] = { id = id, name = gem.name }
		end
	end
	for name, variants in pairs(build.data.itemBasesByName) do
		local base = variants[1]
		if base then bases[#bases+1] = { name = name, kind = base.type } end
	end
	for id, node in pairs(build.spec.nodes) do
		if node.x and node.y and node.type ~= "Mastery" then
			nodes[#nodes+1] = { id = id, name = node.dn or "", kind = node.type,
				x = node.x, y = node.y, links = node.linkedId, stats = node.sd,
				icon = node.type == "OnlyImage" and node.activeEffectImage or node.icon,
				cx = node.group and node.group.x * build.spec.tree.scaleImage,
				cy = node.group and node.group.y * build.spec.tree.scaleImage,
				ascendancy = node.ascendancyName,
				start = SKIP_NODE_TYPES[node.type] or false }
		end
	end
	return { gems = gems, bases = bases, nodes = nodes }
end

local function gearSlots()
	local slots = {}
	for _, slot in ipairs(build.itemsTab.orderedSlots) do
		if not slot.nodeId and not slot.parentSlot and slot:IsShown() then
			slots[#slots+1] = { name = slot.slotName, item = slot.selItemId, set = slot.weaponSet }
		end
	end
	return slots
end

local function equip(req)
	local tab = build.itemsTab
	if req.auto and req.raw then
		local candidate = new("Item"):Item(req.raw)
		if not candidate.base then error("Unknown item base.", 0) end
		local best, score = nil, -1
		for _, option in ipairs(gearSlots()) do
			if tab:IsItemValidForSlot(candidate, option.name) then
				local priority = option.name == req.slot and 2 or option.item == 0 and 1 or 0
				if priority > score then best, score = option.name, priority end
			end
		end
		if not best then error("No compatible equipment slot for this item.", 0) end
		req.slot = best
	end
	local slot = tab.slots[req.slot]
	if not slot or slot.nodeId or not slot:IsShown() then error("Choose an available slot.", 0) end
	local item
	if req.raw then
		item = new("Item"):Item(req.raw)
		if not item.base then error("Unknown item base. Copy an item in game or choose a base.", 0) end
	elseif req.item then
		item = assert(tab.items[req.item], "Unknown item")
	end
	if item then
		if not tab:IsItemValidForSlot(item, req.slot) then error("This item does not fit " .. req.slot .. ".", 0) end
		for _, other in ipairs(gearSlots()) do
			if other.item == item.id and other.name ~= req.slot then
				error("Unequip this item from " .. other.name .. " first.", 0)
			end
		end
		if not item.id then tab:AddItem(item, true) end
	end
	slot:SetSelItemId(item and item.id or 0)
	tab:PopulateSlots()
	if item and slot.selItemId ~= item.id then error("Incompatible equipment.", 0) end
end

local function editSkill(req)
	local tab = build.skillsTab
	if req.op == "add_skill" then
		local gem = build.data.gems[req.gemId]
		if not gem or not gem.gameId or gem.grantedEffect.support then error("Choose an active gem.", 0) end
		tab:LoadSkill({ elem = "Skill", attrib = { enabled = "true" },
			{ elem = "Gem", attrib = { gemId = gem.gameId, level = tostring(tab:ProcessGemLevel(gem) or 1),
				quality = "0", enabled = "true" } } }, tab.activeSkillSetId)
		tab:SetActiveSkillSet(tab.activeSkillSetId)
		if #tab.socketGroupList == 1 then build.mainSocketGroup = 1 end
		return
	end
	local group = groupAt(req.group)
	if req.op == "skill_set" then
		if group.forcedBoth or tab:IsSocketGroupWeaponSetLocked(group) then error("Weapon set is fixed.", 0) end
		group.set1, group.set2, group.set3 = req.set ~= 2, req.set ~= 1, false
		tab:ProcessSocketGroup(group)
		return
	end
	if req.op == "remove_skill" then
		table.remove(tab.socketGroupList, req.group)
		if build.mainSocketGroup >= req.group then build.mainSocketGroup = math.max(1, build.mainSocketGroup - 1) end
		return
	end
	local gem = assert(group.gemList[req.slot], "Unknown gem")
	if req.level then gem.level = math.min(40, math.max(1, math.floor(req.level))) end
	if req.quality then gem.quality = math.min(100, math.max(0, math.floor(req.quality))) end
	if req.enabled ~= nil then gem.enabled = req.enabled end
	tab:ProcessSocketGroup(group)
end

function handlers.character(req)
	if req.xml then handlers.load_xml(req) else handlers.new_build(req) end
	local tab = build.itemsTab
	if req.op == "supports" then return listSupports(req) end
	if req.op == "equip" then
		equip(req)
	elseif req.op == "weapon" then
		assert(req.set == 1 or req.set == 2, "Invalid weapon set")
		tab.activeItemSet.weaponSet = req.set
	elseif req.op == "add_skill" or req.op == "remove_skill" or req.op == "gem" or req.op == "skill_set" then
		editSkill(req)
	elseif req.op == "alloc" or req.op == "dealloc" then
		local node = findNode(req.node)
		if SKIP_NODE_TYPES[node.type] then error("Cannot edit a starting node.", 0) end
		build.spec.allocMode = (req.set == 1 or req.set == 2) and req.set or 0
		handlers[req.op](req)
		if req.op == "alloc" and not node.alloc then error("This path cannot be allocated in the selected set.", 0) end
	elseif req.op == "set_level" or req.op == "set_main" or req.op == "remove_gem" or req.op == "add_support" then
		handlers[req.op](req)
	elseif req.op ~= "open" then
		error("Unknown character edit.", 0)
	end
	local reply = edited()
	reply.xml = build:SaveDB("code")
	reply.weapon = tab.activeItemSet.weaponSet
	reply.calculatedSet = build.calcsTab.mainEnv.weaponSet
	reply.equippedSlot = req.auto and req.slot or nil
	reply.skillSets = {}
	for index, group in ipairs(build.skillsTab.socketGroupList) do
		reply.skillSets[index] = {
			set = group.set1 and group.set2 and 0 or group.set1 and 1 or 2,
			locked = group.forcedBoth or build.skillsTab:IsSocketGroupWeaponSetLocked(group),
			granted = group.sourceItem ~= nil or group.source == "Default Attack",
		}
	end
	reply.slots = gearSlots()
	reply.inventory = {}
	for id, item in pairs(tab.items) do
		local fits = {}
		for _, slot in ipairs(reply.slots) do
			if tab:IsItemValidForSlot(item, slot.name) then fits[#fits+1] = slot.name end
		end
		reply.inventory[#reply.inventory+1] = { id = id, name = item.name, raw = item:BuildRaw(), fits = fits,
			kind = item.base and item.base.type, rarity = item.rarity,
			baseId = item.base and item.base.id, title = item.title }
	end
	reply.costs = {}
	for id, node in pairs(build.spec.nodes) do
		if not node.alloc and node.path then reply.costs[tostring(id)] = #node.path end
	end
	if req.op == "open" then reply.catalog = characterCatalog() end
	return reply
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
