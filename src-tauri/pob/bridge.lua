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
-- numbers {xml} opens a build and adds `numbers`: damage per skill, Spirit, gear and what
-- Path of Building assumes about the fight (the build lab's Overview).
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

-- ---- Damage PoB leaves out ----
--
-- PoB still has the Path of Exile 1 Impale and sets its chance to zero. In Path of Exile 2
-- (1.0 on): an Impale stores 30% of the hit's physical damage before mitigation, a target
-- holds 20, each hit takes out one (strongest first) and deals the stored damage on top, and
-- a hit that can Impale never takes one out. The lines below become ordinary PoB modifiers,
-- so passives, gems and items count wherever PoB would count them; `fightDamage` does the
-- rest. Numbers from here are shown as OpenExile's estimate, never as PoB's.
local IMPALE = { stored = 0.3, max = 20 }

-- Lines read here and not by PoB, so the app can say "estimated".
local ownLines = { }

local function readMoreLines()
	local parse = modLib.parseMod
	local function mod(...)
		return { modLib.createMod(...) }
	end
	local SIGN = { increased = 1, reduced = -1, more = 1, less = -1 }
	local function magnitude(value, kind)
		if SIGN[kind] then
			return mod("OEImpaleMagnitude", (kind == "more" or kind == "less") and "MORE" or "INC", SIGN[kind] * tonumber(value))
		end
	end
	local thisHand = { type = "Condition", var = "{Hand}Attack" }
	local LINES = {
		["^(%d+%.?%d*)%% (%a+) impale magnitude$"] = magnitude,
		["^(%d+%.?%d*)%% surpassing chance to extract an additional impale$"] = function(n) return mod("OEImpaleExtract", "BASE", tonumber(n) / 100) end,
		["^you can apply %+(%d+) maximum impales on targets$"] = function(n) return mod("OEImpaleMax", "BASE", tonumber(n)) end,
		["^hits with this weapon impale (%d+) times$"] = function(n) return mod("OEImpaleHits", "BASE", tonumber(n), thisHand) end,
		["^hits with this weapon impale$"] = function() return mod("OEImpaleHits", "BASE", 1, thisHand) end,
		["^hits impale (%d+) times$"] = function(n) return mod("OEImpaleHits", "BASE", tonumber(n)) end,
		["^hits impale$"] = function() return mod("OEImpaleHits", "BASE", 1) end,
		["^critical hits impale (%d+) times$"] = function(n) return mod("OEImpaleCrits", "BASE", tonumber(n)) end,
		["^critical hits impale$"] = function() return mod("OEImpaleCrits", "BASE", 1) end,
		["^critical hits inflict impale$"] = function() return mod("OEImpaleCrits", "BASE", 1) end,
	}
	-- The rest of the line is PoB's to read; these say when it applies.
	local ENDINGS = {
		[" with ambushing skills"] = { type = "Condition", var = "OEAmbushing" },
		[" if your hits have extracted impale in the past 8 seconds"] = { type = "Condition", var = "OEExtracted" },
		[" if you've inflicted a damaging ailment in the past 8 seconds"] = { type = "Condition", var = "OEAilment" },
		[" per impale on target"] = { type = "Multiplier", var = "ImpaleStacks", actor = "enemy" },
	}
	modLib.parseMod = function(line, ...)
		if type(line) == "string" then
			local low = line:lower():gsub("%s+$", "")
			if low:find("impale", 1, true) or low:find("ambush", 1, true) or low:find("damaging ailment", 1, true) then
				for pattern, make in pairs(LINES) do
					local one, two = low:match(pattern)
					local list = one and make(one, two)
					if list then
						ownLines[low] = true
						return list
					end
				end
				for ending, tag in pairs(ENDINGS) do
					if low:sub(-#ending) == ending then
						local list, extra = parse(line:sub(1, #low - #ending))
						if list and #list > 0 and not extra then
							for _, m in ipairs(list) do
								m[#m + 1] = copyTable(tag)
							end
							ownLines[low] = true
							return list
						end
					end
				end
			end
		end
		return parse(line, ...)
	end
end

-- PoB reads the whole tree while it starts, so this goes in as soon as its parser is there.
local loadModule = LoadModule
function LoadModule(...)
	local function done(...)
		if loadModule and modLib and modLib.parseMod then
			LoadModule, loadModule = loadModule, nil
			readMoreLines()
		end
		return ...
	end
	return done(loadModule(...))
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

do
	-- The same for what gems do.
	local function stat(name, kind)
		return { modLib.createMod(name, kind, nil) }
	end
	local map = data.skillStatMap
	map["inflict_impale_X_times_on_hit"] = stat("OEImpaleHits", "BASE")
	map["impale_magnitude_+%"] = stat("OEImpaleMagnitude", "INC")
	map["active_skill_impale_magnitude_+%_final"] = stat("OEImpaleMagnitude", "MORE")
	map["extract_up_to_X_additional_impale_stacks_on_hit"] = stat("OEImpaleExtract", "BASE")
	-- Whispers of the Damned: PoB loads the gem but uses none of this.
	map["dark_whispers_cry_gain_all_damage_%_as_chaos"] = map["dark_whispers_cry_gain_all_damage_%_as_chaos"] or stat("OEWhispersChaos", "BASE")
	map["base_warcry_echo_X_times"] = map["base_warcry_echo_X_times"] or stat("OEWarcryEchoes", "BASE")
	map["warcry_echo_delay_ms_from_support"] = map["warcry_echo_delay_ms_from_support"] or stat("OEWarcryEchoDelay", "BASE")
	map["support_echoing_cry_warcry_monster_power_+%_final"] = map["support_echoing_cry_warcry_monster_power_+%_final"] or stat("OEWarcryPower", "MORE")
	map["cannot_impale"] = { modLib.createMod("OECannotImpale", "FLAG", true) }
	map["cannot_extract_impale"] = { modLib.createMod("OECannotExtract", "FLAG", true) }
	map["spells_can_extract_impale"] = { modLib.createMod("OESpellsExtract", "FLAG", true) }
end

-- What the player chose about the fight. Kept with the build, in PoB's own settings, so every
-- step, branch and AI proposal has it: a second skill that hits part of the time (it can take
-- out the Impales the main skill puts in), and whether attacks come from Stealth.
local function skillName(group)
	local active = group.displaySkillList and group.displaySkillList[1]
	local effect = active and active.activeEffect and active.activeEffect.grantedEffect
	if effect then return effect.name end
	for _, gem in ipairs(group.gemList or { }) do
		if not (gem.gemData and gem.gemData.grantedEffect and gem.gemData.grantedEffect.support) then return gem.nameSpec end
	end
end

local function fightInputs()
	local tab = build and build.configTab
	local set = tab and tab.configSets and tab.configSets[tab.activeConfigSetId]
	return set and set.input or { }
end

local function fightChoices()
	local input = fightInputs()
	local out = { ambush = input.oeAmbush == true, broken = input.conditionEnemyArmourBroken == true, share = 0 }
	if type(input.oeSecondSkill) == "string" then
		for i, group in ipairs(build.skillsTab.socketGroupList) do
			if i ~= build.mainSocketGroup and group.enabled ~= false and skillName(group) == input.oeSecondSkill then
				out.second, out.name = i, input.oeSecondSkill
				out.share = math.max(0.05, math.min(0.9, tonumber(input.oeShare) or 0.25))
				break
			end
		end
	end
	return out
end

-- How many Impales each hand of a skill puts in and takes out per hit.
local function impaleHands(skill, inHand)
	local list, hands = skill.skillModList, { }
	local types = skill.skillTypes or { }
	if not list or not types[SkillType.Hit] then return hands end
	for i, key in ipairs({ "weapon1Cfg", "weapon2Cfg" }) do
		if skill[key] and (not inHand or inHand[i]) then hands[#hands + 1] = { cfg = skill[key], hand = i } end
	end
	if #hands == 0 then hands[1] = { cfg = skill.skillCfg } end
	for _, hand in ipairs(hands) do
		local cfg = hand.cfg
		local none = list:Flag(cfg, "OECannotImpale")
		hand.puts = none and 0 or list:Sum("BASE", cfg, "OEImpaleHits")
		hand.critPuts = none and 0 or list:Sum("BASE", cfg, "OEImpaleCrits")
		local can = hand.puts == 0 and not list:Flag(cfg, "OECannotExtract")
			and (types[SkillType.Attack] or list:Flag(cfg, "OESpellsExtract"))
		hand.takes = can and 1 + list:Sum("BASE", cfg, "OEImpaleExtract") or 0
		hand.magnitude = (1 + list:Sum("INC", cfg, "OEImpaleMagnitude") / 100) * list:More(cfg, "OEImpaleMagnitude")
	end
	return hands
end

-- Whispers of the Damned empowers the next attacks, one per 10 Power in range (a boss is 20),
-- and those gain part of their damage as extra Chaos. Nil when it does nothing for `skill`.
local function whispersOf(env, skill)
	local types = skill.skillTypes or { }
	if not types[SkillType.Attack] or types[SkillType.Triggered] then return end
	for _, cry in ipairs(env.player.activeSkillList) do
		local effect = cry.activeEffect and cry.activeEffect.grantedEffect
		if effect and effect.name == "Whispers of the Damned" and cry.skillModList then
			local list, cfg, modDB = cry.skillModList, cry.skillCfg, env.modDB
			local gain = list:Sum("BASE", cfg, "OEWhispersChaos")
			if gain <= 0 then return end
			local power = modDB:Override(nil, "WarcryPower")
				or math.max(modDB:Sum("BASE", nil, "WarcryPower") * (1 + modDB:Sum("INC", nil, "WarcryPower") / 100), modDB:Sum("BASE", nil, "MinimumWarcryPower"))
			power = math.min(power * list:More(cfg, "OEWarcryPower"), math.max(list:Sum("BASE", cfg, "WarcryPowerCap"), 10))
			local per = math.max(list:Sum("BASE", cfg, "WarcryPowerPer"), 1)
			local echoes = list:Sum("BASE", cfg, "OEWarcryEchoes")
			local cast = (effect.castTime or 0.8) / math.max(calcLib.mod(list, cfg, "WarcrySpeed"), 0.01)
			if list:Flag(cfg, "InstantWarcry") or cry.skillData.SupportedByAutoexertion then cast = 0 end
			return { gain = gain, attacks = math.max(1, math.floor(power / per + 0.0001)), echoes = echoes,
				delay = list:Sum("BASE", cfg, "OEWarcryEchoDelay") / 1000,
				cycle = calcSkillCooldown(list, cfg, cry.skillData) + cast }
		end
	end
end

do
	local calcs = require("Modules.CalcBase")
	local offence = calcs.offence
	calcs.offence = function(env, actor, skill, ...)
		if not build or actor ~= env.player or not skill or not skill.skillModList then
			return offence(env, actor, skill, ...)
		end
		local choices = fightChoices()
		local cfg, list = skill.skillCfg, skill.skillModList
		-- Before the hit is worked out: which conditions hold, and how many Impales are there.
		local puts, takes = 0, 0
		local function add(other, weight)
			for _, hand in ipairs(impaleHands(other)) do
				puts = puts + weight * (hand.puts + hand.critPuts * 0.2)
				takes = takes + weight * hand.takes
			end
		end
		add(skill, 1 - choices.share)
		for _, other in ipairs(choices.second and env.player.activeSkillList or { }) do
			if other.socketGroup == build.skillsTab.socketGroupList[choices.second] then
				add(other, choices.share)
				break
			end
		end
		local limit = IMPALE.max + list:Sum("BASE", cfg, "OEImpaleMax")
		cfg.skillCond = cfg.skillCond or { }
		cfg.skillCond.OEAmbushing = choices.ambush or nil
		cfg.skillCond.OEExtracted = puts > 0 and takes > 0 or nil
		cfg.skillCond.OEAilment = list:Sum("BASE", cfg, "PoisonChance", "BleedChance") > 0 or nil
		-- More put in than taken out keeps the target full.
		env.enemyDB.multipliers.ImpaleStacks = puts > 0 and puts >= takes and limit or 0

		local out = actor.output
		local whispers = whispersOf(env, skill)
		local before, mods = { }, #list
		if whispers then
			for key, value in pairs(out) do before[key] = value end
		end

		offence(env, actor, skill, ...)

		local active = { out.MainHand and out.MainHand.AverageHit and true or false, out.OffHand and out.OffHand.AverageHit and true or false }
		local hands = impaleHands(skill, (active[1] or active[2]) and active or nil)
		local rate = (out.HitSpeed or out.Speed or 0) * (out.DpsMultiplier or 1)
		local armour = math.max(calcLib.val(env.enemyDB, "Armour") or 0, 0)
		for _, hand in ipairs(hands) do
			local from = hand.hand == 1 and out.MainHand or hand.hand == 2 and out.OffHand or out
			hand.cfg = nil
			hand.rate = rate / #hands * (from.HitChance or out.HitChance or 100) / 100
			hand.crit = (from.CritChance or out.CritChance or 0) / 100
			hand.stored = IMPALE.stored * hand.magnitude * (from.PhysicalStoredCombinedAvg or 0)
			hand.critStored = IMPALE.stored * hand.magnitude * (from.PhysicalStoredCritAvg or 0)
			if hand.critPuts > 0 then hand.takes = hand.takes * (1 - hand.crit) end
			local hit, dealt = from.PhysicalStoredHitAvg or 0, from.PhysicalHitAverage or 0
			local function after(raw)
				return raw * (1 - math.min(calcs.armourReductionF(armour, raw), 90) / 100)
			end
			-- What else the enemy takes or resists, from PoB's own result for this hit.
			local rest = hit > 0 and after(hit) > 0 and dealt / after(hit) or 1
			hand.gain = function(extra)
				return rest * (after(hit + extra) - after(hit))
			end
		end
		if skill.skillData and skill.skillData.combinesHitsWhenDualWielding and #hands == 2 then
			-- One hit with both weapons: if either can Impale, it takes none out.
			local a, b = hands[1], hands[2]
			for _, hand in ipairs(hands) do hand.rate = hand.rate * 2 end
			if a.puts + b.puts > 0 then a.takes, b.takes = 0, 0 else b.takes = 0 end
		end
		out.OEImpale = { hands = hands, limit = limit, stacks = env.enemyDB.multipliers.ImpaleStacks,
			average = skill.skillData and skill.skillData.showAverage and true or false }

		local uses = out.Speed or 0
		if whispers and uses > 0 then
			-- The same skill once more with every attack empowered. What the first run added to the
			-- skill is taken off for it and put back afterwards.
			local added = { }
			for i = #list, mods + 1, -1 do added[i], list[i] = list[i], nil end
			list:NewMod("DamageGainAsChaos", "BASE", whispers.gain, "Whispers of the Damned", ModFlag.Attack)
			local breakdown = actor.breakdown
			actor.output, actor.breakdown = before, nil
			local ok, err = pcall(offence, env, actor, skill, ...)
			actor.output, actor.breakdown = out, breakdown
			for i = #list, mods + 1, -1 do list[i] = nil end
			for i, m in pairs(added) do list[i] = m end
			if not ok then error(err, 0) end
			-- An echo tops the count up; what is left of the shout before does not add to it.
			local attacks = whispers.attacks + whispers.echoes * math.min(whispers.attacks, whispers.delay * uses)
			local share = math.min(1, attacks / uses / whispers.cycle)
			out.OEWhispers = { share = share, attacks = attacks, gain = whispers.gain, cycle = whispers.cycle,
				hit = math.max(0, (before.TotalDPS or 0) - (out.TotalDPS or 0)),
				-- The strongest poisons count, so a few empowered attacks can fill the places.
				dot = math.max(0, (before.TotalDotDPS or 0) - (out.TotalDotDPS or 0)),
				places = before.PoisonStackPotential or 0,
				-- From the first empowered attack until the poison of the last one ends.
				lasts = math.min(1, ((whispers.echoes > 0 and whispers.echoes * whispers.delay + whispers.attacks / uses or attacks / uses)
					+ (out.PoisonDuration or 0)) / whispers.cycle) }
		end
	end
end

local function perSecond(output)
	if output.OEImpale and output.OEImpale.average then
		return (tonumber(output.TotalDPS) or 0) + (tonumber(output.TotalDotDPS) or 0)
	end
	local value = tonumber(output.CombinedDPS) or 0
	return value == 0 and output.Minion and tonumber(output.Minion.CombinedDPS) or value
end

-- Damage per second as the player fights: the main skill, the second skill for its share of
-- the time, and the Impales one hit leaves and another takes out.
local function fightDamage(first, second, share)
	local putIn, puts, hits, takes = { }, 0, { }, 0
	local function add(output, weight)
		for _, hand in ipairs(output.OEImpale and output.OEImpale.hands or { }) do
			for _, part in ipairs({ { hand.puts, hand.stored }, { hand.critPuts * hand.crit, hand.critStored } }) do
				if part[1] > 0 and part[2] > 0 then
					putIn[#putIn + 1] = { rate = weight * hand.rate * part[1], stored = part[2] }
					puts = puts + weight * hand.rate * part[1]
				end
			end
			if hand.takes > 0 then
				hits[#hits + 1] = { rate = weight * hand.rate, takes = hand.takes, gain = hand.gain }
				takes = takes + weight * hand.rate * hand.takes
			end
		end
	end
	add(first, second and 1 - share or 1)
	if second then add(second, share) end
	local used, stored, left = math.min(puts, takes), 0, math.min(puts, takes)
	table.sort(putIn, function(a, b) return a.stored > b.stored end)
	for _, part in ipairs(putIn) do
		local n = math.min(left, part.rate)
		stored, left = stored + n * part.stored, left - n
	end
	stored = used > 0 and stored / used or 0
	local impale = 0
	for _, hit in ipairs(used > 0 and hits or { }) do
		impale = impale + hit.rate * hit.gain(hit.takes * used / takes * stored)
	end
	local skills = perSecond(first)
	if second then
		-- Hits happen only while a skill is used. Poison, bleed and ignite keep going between
		-- its uses, and both skills share the few that count, the strongest first.
		local a, b = perSecond(first), perSecond(second)
		skills = 0
		for _, ailment in ipairs({ "Poison", "Bleed", "Ignite" }) do
			local function part(output, value, weight)
				local dps = tonumber(output["Total" .. ailment .. "DPS"]) or tonumber(output[ailment .. "DPS"]) or 0
				local full = tonumber(output[ailment .. "StackPotential"]) or 0
				dps = math.max(0, math.min(dps, value))
				-- PoB's number is for `full` of the places taken; below 1 it is already less.
				return { dps = full > 0 and dps / math.min(1, full) or 0, filled = math.min(1, full * weight), counted = full > 0 and dps or 0 }
			end
			local x, y = part(first, a, 1 - share), part(second, b, share)
			a, b = a - x.counted, b - y.counted
			if y.dps > x.dps then x, y = y, x end
			skills = skills + x.dps * x.filled + y.dps * math.min(1 - x.filled, y.filled)
		end
		skills = skills + a * (1 - share) + b * share
	end
	local whispers, info = 0, first.OEWhispers
	for _, part in ipairs({ { first.OEWhispers, second and 1 - share or 1 }, { second and second.OEWhispers, share } }) do
		local w, weight = part[1], part[2]
		if w then
			whispers = whispers + weight * w.share * w.hit
			if weight == 1 or w == first.OEWhispers or not first.OEWhispers or first.OEWhispers.dot == 0 then
				whispers = whispers + math.min(1, w.lasts, weight * w.share * math.max(1, w.places)) * w.dot
			end
		end
	end
	return { total = skills + impale + whispers, impale = impale, whispers = whispers,
		empowered = info and info.share or nil, chaosGain = info and info.gain or nil, puts = puts, takes = takes, stored = stored,
		limit = first.OEImpale and first.OEImpale.limit, stacks = first.OEImpale and first.OEImpale.stacks }
end

-- The same for a PoB result, with the second skill worked out by `calc`.
local function fightOf(output, calc)
	if not output.OEFight then
		local choices = fightChoices()
		local second
		if choices.second then
			calc = calc or build.calcsTab:GetMiscCalculator()
			second = calc({ mainSocketGroup = choices.second }, false, nil, true)
		end
		output.OEFight = fightDamage(output, second, choices.share)
	end
	return output.OEFight
end

-- How a line of a passive is treated: read by PoB, estimated here, or left out.
local function lineStatus(node, i)
	local m = node.mods and node.mods[i]
	if ownLines[tostring(node.sd[i]):lower()] then return "estimated" end
	if m and not m.combined and (m.extra or not m.list or #m.list == 0) then return "not counted" end
	return "counted"
end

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

-- Items whose granted skill costs no Spirit in game, though PoB charges for it. Its supports
-- still cost theirs. Only what the owner has seen in game goes here.
local FREE_SKILL_ITEMS = { ["Cospri's Will"] = true }

-- Raised with RULES in src/lab/numbers.ts when saved numbers have to be worked out again.
local RULES = 6

-- An imported character lists an item's skill among its own skills, with its supports, and PoB
-- adds the item's skill once more. Marks the listed one as the item's: free, apart from supports.
local function markItemSkills()
	local free = { }
	for _, slot in ipairs(build.itemsTab.orderedSlots or { }) do
		local item = build.itemsTab.items[slot.selItemId or 0]
		if item and FREE_SKILL_ITEMS[item.title] then
			for _, skill in ipairs(item.grantedSkills or { }) do
				free[skill.skillId] = item
			end
		end
	end
	local listed = { }
	for _, group in ipairs(build.skillsTab.socketGroupList) do
		group.listedFor = nil
		for _, gem in ipairs(group.source and { } or group.gemList) do
			local id = gem.skillId or gem.gemData and gem.gemData.grantedEffectId
			gem.noReservation = id and free[id] and true or nil
			if gem.noReservation then
				group.listedFor, listed[id], free[id] = free[id], free[id], nil
			end
		end
	end
	-- PoB's own copy, which the page leaves out.
	for _, group in ipairs(build.skillsTab.socketGroupList) do
		local gem = group.gemList[1]
		group.copy = group.sourceItem and gem and listed[gem.skillId] == group.sourceItem or nil
	end
end

local function recalc()
	-- PoB makes these lists again whenever it reads an item, so this runs every time.
	for _, item in pairs(build.itemsTab.items) do
		if FREE_SKILL_ITEMS[item.title] then
			for _, skill in ipairs(item.grantedSkills or { }) do
				skill.noReservation = true
			end
		end
	end
	markItemSkills()
	build.buildFlag = true
	frame()
end

-- Stats the app shows. Missing values stay out of the reply.
local STAT_KEYS = {
	"Life", "LifeUnreserved", "EnergyShield", "Mana", "ManaUnreserved", "Spirit", "Armour", "Evasion",
	"EvadeChance", "DeflectionRating", "DeflectChance", "BlockChance", "SpellSuppressionChance",
	"FireResist", "ColdResist", "LightningResist", "ChaosResist", "TotalEHP",
	"PhysicalMaximumHitTaken", "FireMaximumHitTaken", "ColdMaximumHitTaken",
	"LightningMaximumHitTaken", "ChaosMaximumHitTaken",
	"LifeRegenRecovery", "ManaRegenRecovery", "EnergyShieldRecharge",
	"TotalDPS", "TotalDotDPS", "AverageDamage", "CombinedDPS",
	"CritChance", "CritMultiplier", "HitChance", "Speed",
	"Str", "Dex", "Int", "MovementSpeedMod", "LootRarity",
}

local function number(value)
	if type(value) == "number" and value == value and value ~= math.huge and value ~= -math.huge then
		return value
	end
end

-- How the main skill's damage is counted. PoB rates some skills per use (`showAverage`:
-- Viper Strike, for one); its CombinedDPS is then one average hit and leaves poison out.
--   "dps"    hits and damage over time per second (PoB's CombinedDPS)
--   "ailing" a per-use skill that also deals damage over time: hits per second + that
--   "use"    a per-use skill without damage over time: damage of one use
local function damageMode(output, skill)
	if not (skill and skill.skillData and skill.skillData.showAverage) then
		return "dps"
	end
	return (number(output.TotalDotDPS) or 0) > 0 and "ailing" or "use"
end

local function mainDamage(output, mode)
	if mode == "ailing" then
		return (number(output.TotalDPS) or 0) + (number(output.TotalDotDPS) or 0)
	elseif mode == "use" then
		return number(output.CombinedAvg) or number(output.AverageDamage) or 0
	end
	local value = number(output.CombinedDPS) or 0
	if value == 0 and output.Minion then
		value = number(output.Minion.CombinedDPS) or 0
	end
	return value
end

local function mainSkill()
	local env = build.calcsTab and build.calcsTab.mainEnv
	return env and env.player and env.player.mainSkill
end

-- Full DPS only means something once a skill is ticked for it in PoB.
local function usesFullDPS()
	for _, group in ipairs(build.skillsTab and build.skillsTab.socketGroupList or { }) do
		if group.includeInFullDPS and group.enabled ~= false then
			return true
		end
	end
	return false
end

-- What the passives cost, the way the game and PoB count it: a point spent with weapon set I
-- also buys one with weapon set II, so only the longer of the two lists costs points.
-- Campaign rewards and passives granted by items (isFreeAllocate) cost nothing.
local function setCounts()
	local counts = { 0, 0 }
	for _, node in pairs(build.spec.allocNodes) do
		if counts[node.allocMode] and not node.isFreeAllocate and not node.ascendancyName then
			counts[node.allocMode] = counts[node.allocMode] + 1
		end
	end
	return counts[1], counts[2]
end

local function pointCost()
	local used = build.spec:CountAllocNodes()
	local set1, set2 = setCounts()
	return used - math.min(set1, set2)
end

-- The most points this level can have: one per level after the first, every campaign reward
-- point, and points from gear.
local function pointLimit(out)
	return build.characterLevel - 1 + (build.maxWeaponSets or 24) + (tonumber(out.ExtraPoints) or 0)
end

local function stats()
	local out = build.calcsTab and build.calcsTab.mainOutput or { }
	local values = { }
	for _, key in ipairs(STAT_KEYS) do
		values[key] = number(out[key])
	end
	local mode = damageMode(out, mainSkill())
	values.MainDamage = mainDamage(out, mode)
	values.MainPerUse = mode == "use" and 1 or 0
	local fight = fightOf(out)
	values.FightDamage = number(fight.total)
	values.ImpaleDamage = number(fight.impale)
	values.WhispersDamage = number(fight.whispers)
	if usesFullDPS() then
		values.FullDPS = number(out.FullDPS)
	end
	values.CountedBy = RULES
	values.PointsSpent = pointCost()
	values.PointsLimit = pointLimit(out)
	-- PoB caps "reserved" at what there is; the shortfall only shows in "unreserved".
	if number(out.Spirit) and number(out.SpiritUnreserved) then
		values.SpiritNeeded = out.Spirit - out.SpiritUnreserved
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

local assumptions

local function summary()
	local spec = build.spec
	local passives, unread = { }, { }
	for id, node in pairs(spec.allocNodes) do
		if not SKIP_NODE_TYPES[node.type] then
			for i, line in ipairs(node.sd or { }) do
				local status = lineStatus(node, i)
				if status ~= "counted" then
					unread[#unread + 1] = { passive = node.dn or tostring(id), line = line, estimated = status == "estimated" or nil }
				end
			end
			passives[#passives + 1] = {
				id = id,
				name = node.dn or tostring(id),
				kind = node.type or "Normal",
				ascendancy = node.ascendancyName,
				free = node.isFreeAllocate and true or nil,
				weaponSet = (node.allocMode and node.allocMode ~= 0) and node.allocMode or nil,
			}
		end
	end
	table.sort(passives, function(a, b) return a.id < b.id end)
	table.sort(unread, function(a, b) return a.passive .. a.line < b.passive .. b.line end)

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
				local skipped = {}
				for _, list in ipairs({ item.enchantModLines, item.runeModLines, item.implicitModLines, item.explicitModLines }) do
					for _, line in ipairs(list or { }) do
						if line.extra and not line.disabled and item:CheckModLineVariant(line) then
							local text = line.line or tostring(line.extra)
							if line.line and line.range then
								local rolled, value = pcall(itemLib.applyRange, line.line, line.range, line.valueScalar)
								if rolled and type(value) == "string" then text = value end
							end
							skipped[#skipped + 1] = text
						end
					end
				end
				items[#items + 1] = {
					slot = slot.slotName,
					name = item.name,
					rarity = item.rarity,
					unsupported = #skipped > 0 and #skipped or nil,
					skippedLines = #skipped > 0 and skipped or nil,
				}
			end
		end
	end
	local choices = fightChoices()
	return { passives = passives, skills = skills, items = items, unread = unread,
		setup = { second = choices.name, share = choices.share, ambush = choices.ambush, broken = choices.broken, assumptions = assumptions() } }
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
	FightDamage = true, MainDamage = true, CombinedDPS = true, FullDPS = true, TotalEHP = true, Life = true, EnergyShield = true,
	Mana = true, Armour = true, Evasion = true, MovementSpeedMod = true, BlockChance = true,
	FireResist = true, ColdResist = true, LightningResist = true, ChaosResist = true,
	Spirit = true, Str = true, Dex = true, Int = true,
	DeflectionRating = true, DeflectChance = true, EvadeChance = true,
}

local function readStat(output, stat, mode)
	if stat == "MainDamage" then
		return mainDamage(output, mode)
	elseif stat == "FightDamage" then
		return fightOf(output).total
	end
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
	if goal.stat == "FullDPS" and not usesFullDPS() then
		error("No skill in this build is ticked for Full DPS in Path of Building. Improve the main skill instead.", 0)
	end
	-- Fixed at the start, so every try is measured the same way.
	goal.mode = damageMode(build.calcsTab.mainOutput, mainSkill())
	return goal
end

-- The goal's value and the limits this output breaks (by stat name).
local function judge(output, goal)
	local broken = { }
	for _, limit in ipairs(goal.limits or { }) do
		if readStat(output, limit.stat, goal.mode) + 1e-6 < limit.min then
			broken[#broken + 1] = limit.stat
		end
	end
	return readStat(output, goal.stat, goal.mode), broken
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
	local choices = goal.stat == "FightDamage" and fightChoices() or { }
	local still
	return function(override, fast)
		local output = calcFunc(override, useFull, fast, not needsEHP)
		if choices.second then
			local second = still
			if not second then
				local with = { mainSocketGroup = choices.second }
				for key, value in pairs(override or { }) do with[key] = value end
				second = calcFunc(with, false, nil, true)
				-- Trying supports on the main skill leaves the second one as it is.
				if fast then still = second end
			end
			output.OEFight = fightDamage(output, second, choices.share)
		else
			output.OEFight = nil
		end
		return output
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
-- Notables and keystones close to the tree with lines nobody counts, so that nobody takes
-- them for useless because the search did not pick them.
local function unreadNearby(reach)
	local list = { }
	for _, node in pairs(build.spec.nodes) do
		if (node.type == "Notable" or node.type == "Keystone") and not node.alloc and not node.ascendancyName
			and node.path and #node.path <= reach then
			local lines = { }
			for i, line in ipairs(node.sd or { }) do
				if lineStatus(node, i) == "not counted" then lines[#lines + 1] = line end
			end
			if #lines > 0 then list[#list + 1] = { passive = nodeName(node), cost = #node.path, lines = lines } end
		end
	end
	table.sort(list, function(a, b)
		if a.cost ~= b.cost then return a.cost < b.cost end
		return a.passive < b.passive
	end)
	return list
end

local function explorePassives(req)
	local goal, points, depth, deadline = exploreRequest(req, 5, 40)
	local original = build:SaveDB("code")
	local startValue = judge(build.calcsTab.mainOutput, goal)
	local stats = { tried = 0, timedOut = false }
	local plan, spent, firstRound = greedy(goal, points, depth, deadline, false, stats)
	local reply = { goal = goal.stat, start = startValue, plan = plan, firstRound = firstRound,
		pointsSpent = spent, tried = stats.tried, timedOut = stats.timedOut, unread = unreadNearby(8) }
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
	local budget = pointCost()
	-- What taking these passives back really frees. Nil when a campaign reward or a passive
	-- granted by an item would go with them: those are not the player's to spend.
	local set1, set2 = setCounts()
	local function refund(nodes)
		local used, one, two = 0, 0, 0
		for _, node in ipairs(nodes) do
			if node.isFreeAllocate then
				return nil
			end
			used = used + 1
			if node.allocMode == 1 then one = one + 1 elseif node.allocMode == 2 then two = two + 1 end
		end
		return used - math.min(set1, set2) + math.min(set1 - one, set2 - two)
	end
	while freed < points and not stats.timedOut do
		local calc, base = calculator(goal)
		local baseValue = judge(base, goal)
		local best
		for _, node in pairs(spec.allocNodes) do
			if not node.ascendancyName and node.type ~= "ClassStart" and node.type ~= "AscendClassStart"
				and node.depends and #node.depends >= 1 and #node.depends <= depth
				and (refund(node.depends) or 0) >= 1 and refund(node.depends) <= points - freed then
				local cost = refund(node.depends)
				local remove = { }
				for _, dep in ipairs(node.depends) do
					remove[dep] = true
				end
				local output = calc({ removeNodes = remove })
				stats.tried = stats.tried + 1
				local value, broken = judge(output, goal)
				local lossPerPoint = (baseValue - value) / cost
				local keepsLimits = #broken == 0 or #startBroken > 0
				if keepsLimits and (not best or lossPerPoint < best.lossPerPoint) then
					best = { node = node, lossPerPoint = lossPerPoint, loss = baseValue - value, cost = cost }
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
		set1, set2 = setCounts()
		freed = budget - pointCost()
	end
	local plan, spent = { }, 0
	if freed > 0 then
		spec.allocMode = 0
		plan, spent = greedy(goal, freed, depth, deadline, false, stats)
	end
	local endValue, endBroken = judge(build.calcsTab.mainOutput, goal)
	local improved = pointCost() <= budget and endValue > startValue + 1e-6 and (#endBroken == 0 or #startBroken > 0)
	local reply = { goal = goal.stat, start = startValue, finish = endValue, removed = improved and removed or { },
		plan = improved and plan or { }, pointsFreed = freed, pointsSpent = spent, improved = improved,
		tried = stats.tried, timedOut = stats.timedOut, unread = unreadNearby(8) }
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
local function statusList(node)
	local list = { }
	for i in ipairs(node.sd or { }) do list[i] = lineStatus(node, i) end
	return list
end

local function searchPassives(req)
	local text = type(req.text) == "string" and req.text:lower() or ""
	if #text < 2 then
		return { passives = { } }
	end
	local list = { }
	for id, node in pairs(build.spec.nodes) do
		local name = node.dn
		if name and not node.ascendancyName and node.type ~= "ClassStart" and node.type ~= "Mastery"
			and (name .. "\n" .. table.concat(node.sd or { }, "\n")):lower():find(text, 1, true) then
			list[#list + 1] = {
				id = id, name = name, kind = node.type, allocated = node.alloc and true or false,
				cost = (not node.alloc and node.path) and #node.path or nil,
				stats = node.sd, status = statusList(node),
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

-- Also decides what the explorer and the AI take on the way.
local chooseAttribute

function handlers.load_xml(req)
	if type(req.xml) ~= "string" or req.xml == "" then
		error("No build text was given.", 0)
	end
	newBuild(req.xml, req.name)
	recalc()
	chooseAttribute()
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
local ATTRIBUTES = { "Strength", "Dexterity", "Intelligence" }

-- The attribute that passives on the way get: the one named, else the one this build took
-- most, else the class's own. PoB alone would always take Strength.
function chooseAttribute(name)
	local spec = build.spec
	local counts, sample = { }, nil
	for id, node in pairs(spec.nodes) do
		if node.isAttribute then
			sample = sample or id
			if node.alloc then counts[node.dn] = (counts[node.dn] or 0) + 1 end
		end
	end
	if not sample then return end
	if not name then
		local class = spec.curClass or { }
		local own = { Strength = class.base_str, Dexterity = class.base_dex, Intelligence = class.base_int }
		for _, option in ipairs(ATTRIBUTES) do
			local better = not name or (counts[option] or 0) > (counts[name] or 0)
				or (counts[option] or 0) == (counts[name] or 0) and (own[option] or 0) > (own[name] or 0)
			if better then name = option end
		end
	end
	local index = spec:GetAttributeIndexForNodeId(sample, name)
	if index > 0 then spec.attributeIndex = index end
	return name
end

-- The next step from every passive back towards the tree the player has, using only passives
-- that serve this weapon set. The same rules as PassiveSpec:GetAllocationPath, but for all
-- passives in one go and no further than a weapon set has points.
local function setPaths(set, limit)
	local spec = build.spec
	local function open(node)
		for _, id in ipairs(node.unlockConstraint and node.unlockConstraint.nodes or { }) do
			if not spec.nodes[id].alloc then return false end
		end
		local variant = node.variantRequirement
		return not variant or variant.effectId and spec:IsNodeVariantVisible(node)
	end
	local queue, far, next = { }, { }, { }
	for _, node in pairs(spec.allocNodes) do
		if (node.allocMode or 0) == 0 or node.allocMode == set then
			queue[#queue+1] = node
			far[node] = 0
		end
	end
	local at = 1
	while queue[at] do
		local node = queue[at]
		at = at + 1
		if far[node] < limit and node.type ~= "Mastery" and open(node) then
			for _, other in ipairs(node.linked) do
				if not far[other] and not other.alloc and open(other) and not SKIP_NODE_TYPES[other.type]
					and other.type ~= "Keystone" and other.type ~= "Socket" and not other.containJewelSocket
					and (node.ascendancyName == other.ascendancyName or node.alloc and not other.ascendancyName) then
					far[other] = far[node] + 1
					next[tostring(other.id)] = node.alloc and -node.id or node.id
					queue[#queue+1] = other
				end
			end
		end
	end
	return next
end

-- What taking or taking back each passive involves, so the tree can show it before a click.
-- `next` is the next passive on the way to the player's tree, negative for the one it joins.
local function treePaths()
	local spec = build.spec
	local limit = build.maxWeaponSets + (tonumber(build.calcsTab.mainOutput.PassivePointsToWeaponSetPoints) or 0)
	local reply = { next = { }, detour = { }, promote = { }, refund = { }, jewels = { }, setLimit = limit }
	local function ids(nodes)
		local list = { }
		for i, node in ipairs(nodes) do list[i] = node.id end
		return list
	end
	local function after(node)
		if #node.intuitiveLeapLikesAffecting > 0 then return 0 end
		return node.path[2] and node.path[2].id or node.pathRoot and -node.pathRoot.id or 0
	end
	for id, node in pairs(spec.nodes) do
		if node.alloc then
			if #node.depends > 1 then reply.refund[tostring(id)] = ids(node.depends) end
		elseif node.path and node.path[1] then
			reply.next[tostring(id)] = after(node)
			if #node.intuitiveLeapLikesAffecting == 0 then
				for i = 2, #node.path do
					local step = node.path[i]
					if step.alloc or not step.path or after(step) ~= (node.path[i + 1] and node.path[i + 1].id or node.pathRoot and -node.pathRoot.id or 0) then
						reply.detour[tostring(id)] = ids(node.path)
						break
					end
				end
			end
			-- Joining a weapon set's branch with a normal point turns that branch normal.
			local root = node.pathRoot
			if root and root.alloc and (root.allocMode or 0) ~= 0 and not reply.promote[tostring(root.id)] then
				reply.promote[tostring(root.id)] = ids(spec:GetAllocationPath(root, root.allocMode, true, root) or { root })
			end
		end
	end
	for id, slot in pairs(build.itemsTab.sockets) do
		if slot.selItemId and slot.selItemId ~= 0 then reply.jewels[tostring(id)] = slot.selItemId end
	end
	reply.setNext = { setPaths(1, limit), setPaths(2, limit) }
	return reply
end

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
				attribute = node.isAttribute and true or nil,
				free = node.isFreeAllocate and true or nil,
				choice = node.isMultipleChoiceOption and true or nil,
				setOnly = node.isOnlyWeaponSet and true or nil,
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

local function inventory(slots, equippedOnly)
	local tab, worn, list = build.itemsTab, { }, { }
	for _, slot in ipairs(slots) do
		worn[slot.item] = true
	end
	for id, item in pairs(tab.items) do
		if worn[id] or not equippedOnly then
			local fits = { }
			for _, slot in ipairs(slots) do
				if not equippedOnly and tab:IsItemValidForSlot(item, slot.name) then fits[#fits+1] = slot.name end
			end
			list[#list+1] = { id = id, name = item.name, raw = item:BuildRaw(), fits = fits,
				kind = item.base and item.base.type, rarity = item.rarity,
				baseId = item.base and item.base.id, title = item.title }
		end
	end
	return list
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
	if req.op == "skill_enabled" then
		group.enabled = req.enabled == true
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

-- Spirit each skill holds, by its place in the skill list.
local function spiritByGroup()
	local index, held = { }, { }
	for i, group in ipairs(build.skillsTab.socketGroupList) do
		index[group] = i
	end
	local env = build.calcsTab.mainEnv
	local max = number(build.calcsTab.mainOutput.Spirit) or 0
	for _, skill in ipairs(env and env.player and env.player.activeSkillList or { }) do
		local at = index[skill.socketGroup]
		local data = skill.skillData or { }
		local amount = (number(data.SpiritReservedBase) or 0) + math.ceil(max * (number(data.SpiritReservedPercent) or 0) / 100)
		if at and amount > 0 then
			held[at] = (held[at] or 0) + amount
		end
	end
	return held
end

-- What PoB was told about the fight: the enemy, and every option changed from its default.
function assumptions()
	local tab = build.configTab
	local set = tab and tab.configSets and tab.configSets[tab.activeConfigSetId]
	local list = { }
	if not set then
		return list
	end
	local function clean(text)
		return (tostring(text):gsub("%^x%x%x%x%x%x%x", ""):gsub("%^%d", ""):gsub("[:%?]%s*$", ""))
	end
	for _, option in ipairs(LoadModule("Modules/ConfigOptions")) do
		if option.var and option.label then
			local value = set.input[option.var]
			if option.var == "enemyIsBoss" and value == nil then
				value = tab.defaultState[option.var]
			elseif option.var == "enemyLevel" and value == nil then
				value = set.placeholder[option.var]
			end
			local always = option.var == "enemyIsBoss" or option.var == "enemyLevel"
			if value ~= nil and value ~= "" and option.type ~= "text" and (always or value ~= tab.defaultState[option.var]) then
				if option.type == "list" then
					for _, choice in ipairs(option.list or { }) do
						if choice.val == value then value = choice.label break end
					end
				end
				list[#list+1] = { label = clean(option.label), value = value == false and "off" or value ~= true and clean(value) or nil }
			end
		end
	end
	return list
end

-- Opens a build and works out every skill in turn (each one needs its own calculation, so
-- this takes a few seconds for a full build). With `count` it stops after that many skills
-- and answers `more`; a call without `xml` then goes on. So the app can drop it in between
-- when the player changes something, as every other command opens its own build.
local numbersRun

function handlers.numbers(req)
	if req.xml then
		numbersRun = nil
		local opened = handlers.load_xml(req)
		numbersRun = { reply = opened, held = spiritByGroup(), main = build.mainSocketGroup, skills = { } }
	elseif not numbersRun then
		error("There is no calculation to go on with.", 0)
	end
	local reply, held, main, skills = numbersRun.reply, numbersRun.held, numbersRun.main, numbersRun.skills
	local groups = build.skillsTab.socketGroupList
	local last = math.min(#groups, #skills + (tonumber(req.count) or #groups))
	for index = #skills + 1, last do
		local group = groups[index]
		local entry = { group = index, name = group.label, enabled = group.enabled ~= false, main = index == main,
			spirit = held[index], set = group.set1 and group.set2 and 0 or group.set1 and 1 or 2,
			basic = group.source == "Default Attack" or nil,
			copy = group.copy,
			from = group.listedFor and group.listedFor.name or group.sourceItem and group.sourceItem.name or group.sourceNode and group.sourceNode.dn or nil }
		if entry.enabled then
			build.mainSocketGroup = index
			local ok = pcall(recalc)
			local out, skill = build.calcsTab.mainOutput, mainSkill()
			-- A group whose gem PoB cannot use leaves another skill as the main one.
			if ok and out and skill and skill.socketGroup == group then
				entry.name = skill.activeEffect.grantedEffect.name
				entry.perUse = skill.skillData.showAverage and true or nil
				entry.rate = number(out.Speed)
				entry.crit = number(out.CritChance)
				entry.critMultiplier = number(out.CritMultiplier)
				entry.hitChance = number(out.HitChance)
				entry.average = number(out.AverageDamage)
				entry.hitDps = number(out.TotalDPS)
				entry.dotDps = number(out.TotalDotDPS)
				entry.poison = number(out.TotalPoisonDPS or out.PoisonDPS)
				entry.ignite = number(out.TotalIgniteDPS or out.IgniteDPS)
				entry.bleed = number(out.TotalBleedDPS or out.BleedDPS)
				entry.minionDps = out.Minion and number(out.Minion.CombinedDPS) or nil
				entry.radius = number(out.AreaOfEffectRadiusMetres)
				entry.duration = number(out.Duration)
			end
		end
		skills[#skills+1] = entry
	end
	if #skills < #groups then
		return { more = true }
	end
	numbersRun = nil
	build.mainSocketGroup = main
	recalc()
	local slots = gearSlots()
	local fight, choices = fightOf(build.calcsTab.mainOutput), fightChoices()
	reply.numbers = { fight = { impale = fight.impale, whispers = fight.whispers, empowered = fight.empowered, chaosGain = fight.chaosGain, puts = fight.puts, takes = fight.takes, stored = fight.stored,
			limit = fight.limit, stacks = fight.stacks, second = choices.name, share = choices.share, ambush = choices.ambush, broken = choices.broken },
		skills = skills, slots = slots, inventory = inventory(slots, true), assumptions = assumptions() }
	return reply
end

local function setFight(req)
	local input = fightInputs()
	if type(req.second) == "string" then
		local found = req.second == ""
		for i, group in ipairs(build.skillsTab.socketGroupList) do
			found = found or i ~= build.mainSocketGroup and group.enabled ~= false and skillName(group) == req.second
		end
		if not found then error("Choose another skill of this build that is turned on.", 0) end
		input.oeSecondSkill = req.second ~= "" and req.second or nil
	end
	if tonumber(req.share) then input.oeShare = math.max(0.05, math.min(0.9, tonumber(req.share))) end
	if req.ambush ~= nil then input.oeAmbush = req.ambush == true or nil end
	if req.broken ~= nil then
		-- PoB's own setting, so its Config tab shows the same.
		input.conditionEnemyArmourBroken = req.broken == true or nil
		build.configTab:BuildModList()
	end
end

function handlers.set_fight(req)
	setFight(req)
	return edited()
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
	elseif req.op == "add_skill" or req.op == "remove_skill" or req.op == "gem" or req.op == "skill_set"
		or req.op == "skill_enabled" then
		editSkill(req)
	elseif req.op == "fight" then
		setFight(req)
	elseif req.op == "alloc" or req.op == "dealloc" then
		local node = findNode(req.node)
		if SKIP_NODE_TYPES[node.type] then error("Cannot edit a starting node.", 0) end
		build.spec.allocMode = (req.set == 1 or req.set == 2) and req.set or 0
		if req.op == "alloc" then
			chooseAttribute(req.attribute)
			-- The path the player was shown, so nothing else is taken.
			local path = req.path and { }
			for i, id in ipairs(req.path or { }) do path[i] = findNode(id) end
			build.spec:AllocNode(node, path)
		else
			build.spec:DeallocNode(node)
		end
		build.spec:AddUndoState()
		if req.op == "alloc" and not node.alloc then error("This path cannot be allocated in the selected set.", 0) end
	elseif req.op == "attribute" then
		local node = findNode(req.node)
		if not node.alloc or not node.isAttribute then error("Choose an attribute passive you have.", 0) end
		build.spec:SwitchAttributeNode(node.id, build.spec:GetAttributeIndexForNodeId(node.id, req.attribute))
		build.spec:BuildAllDependsAndPaths()
		build.spec:AddUndoState()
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
	reply.inventory = inventory(reply.slots)
	reply.attribute = chooseAttribute()
	reply.tree = treePaths()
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
			if req.cmd ~= "numbers" then numbersRun = nil end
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
