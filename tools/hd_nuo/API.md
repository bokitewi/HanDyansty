# 大傩 / 傩仪 事件编写接口（2026-11-25）

给编写 45 条随机事件的人看。框架已写好，事件只负责：选演员、正文、选项效果。
策划原文：`tools/hd_nuo/data/royal_events.json`（大傩 25 条）、`local_events.json`（傩仪 20 条）、`nuo_design_spec.json`（规则）。

- mod 根：`E:\documents\Paradox Interactive\Crusader Kings III\mod\HanDyansty`
- 原版（1.21.0.3，只读核对用）：`D:\SteamLibrary\steamapps\common\Crusader Kings III\game`
- 游戏在运行时不要写文件（先 `tasklist | grep -i ck3`）。不要启动游戏。不要 git commit。
- **只新建自己被分配的文件，不改任何别的文件。** 框架有缺口就在报告里写出来，不要自己去改框架文件。

## 框架文件（只读）

| 文件 | 内容 |
|---|---|
| `common/activities/activity_types/zz_hd_nuo_activities.txt` | 两个活动、阶段、排程 |
| `common/on_action/zz_hd_nuo_on_actions.txt` | 各阶段事件池 `hd_nuo_<type>_<phase>_pool` |
| `common/scripted_effects/zz_hd_nuo_effects.txt` | 效果 |
| `common/scripted_triggers/zz_hd_nuo_triggers.txt` | 触发器 |
| `events/zz_hd_nuo_core_events.txt` | 核心检定、辟邪入口、结算（namespace hd_nuo） |

阶段键：大傩 `hd_nuo_imperial_prepare / _chant / _dance / _expel / _gifts`；傩仪 `hd_nuo_local_prepare / _chant / _dance / _expel`。
事件编号：千位 = 阶段（1 准备、2 诵辞、3 起舞、4 送疫、5 辟邪）。

时序：事件池在第 3/4/8 日抽取，核心在第 9 日（pre_core 事件一律在核心之前）。唯一例外是傩仪 4005「散场之前」，是 post_core：核心第 4 日、事件第 8 日，不进池，由阶段直接触发。它的 trigger 要求 `hd_nuo_core_done_trigger = { CORE = expel }`。

## 事件骨架

```
namespace = hd_nuo_imperial      # 或 hd_nuo_local；每个文件顶部都写

hd_nuo_imperial.1001 = {
	type = activity_event
	title = hd_nuo_imperial.1001.t
	desc = {
		first_valid = {
			triggered_desc = {
				trigger = { exists = scope:hd_nuo_a }
				desc = hd_nuo_imperial.1001.desc           # 具名版正文
			}
			desc = hd_nuo_imperial.1001.desc_generic       # 匿名通用版正文
		}
	}
	theme = festival_activity
	override_background = { reference = tgp_asia_throne_room }   # 傩仪用 tgp_chinese_city；也可选 tgp_chinese_corridor_night、tgp_courtyard_asia、tgp_alley_night_asia、tgp_docks_asia 等原版背景（先在原版 common/event_backgrounds 里确认键存在）
	left_portrait = { character = root animation = thinking }
	right_portrait = {
		trigger = { exists = scope:hd_nuo_a }
		character = scope:hd_nuo_a
		animation = worry
	}

	trigger = {
		hd_nuo_event_base_trigger = { TYPE = imperial PHASE = hd_nuo_imperial_prepare ID = 1001 }
		# 只有具名版的事件（无 generic_variant）在这里查演员是否存在，见下「触发块」
	}

	immediate = {
		hd_nuo_event_setup_effect = { ID = 1001 }     # 必须第一行：存 scope:activity / scope:host / scope:hd_nuo_fangxiang / scope:hd_nuo_leader，写本场已出现标记
		scope:activity = {
			random_attending_character = {
				limit = { hd_nuo_official_trigger = yes }
				save_scope_as = hd_nuo_a
			}
			random_attending_character = {
				limit = {
					hd_nuo_powerful_guest_trigger = yes
					NOT = { this = scope:hd_nuo_a }
				}
				save_scope_as = hd_nuo_b
			}
		}
		# 具名版需要两人都在；缺一个就整体用通用版
		if = {
			limit = { NOT = { exists = scope:hd_nuo_b } }
			clear_saved_scope = hd_nuo_a
		}
	}

	# 具名版选项
	option = {
		name = hd_nuo_imperial.1001.a
		trigger = { exists = scope:hd_nuo_a }
		hd_nuo_pay_gold_effect = { AMOUNT = 10 }
		hd_nuo_score_up_effect = { VALUE = 5 }
		scope:hd_nuo_a = { add_opinion = { target = root modifier = disappointed_opinion opinion = -10 } }
		ai_chance = { base = 10 }
	}
	# 通用版选项
	option = {
		name = hd_nuo_imperial.1001.ga
		trigger = { NOT = { exists = scope:hd_nuo_a } }
		...
	}
}
```

- 一条事件的所有变体（generic_variant、host_is_chant_leader_variant、host_leads_variant、gift_mode_none_variant）都写在**同一个事件编号**里：正文用 `first_valid` + `triggered_desc`，选项用 `trigger` 区分。不要另开编号。
- 变体优先级：gift_mode_none（辟邪选了不普赐）> host_is_chant_leader / host_leads（主办者就是领唱者）> 具名版 > generic。按 JSON 里各变体的 trigger 说明写。
- 有 generic_variant 的事件**永远可以入池**（缺演员就走通用版），trigger 里不要查演员。
- 没有 generic_variant 的事件（JSON `pool.requires_special_guest = true`）在 trigger 里查演员，查不到就不入池。
- 匿名角色（执事、群众、鼓手等）没有作用域：不加好感、不做检定、不存 scope。
- 同一事件里不同发言的具名角色必须互不相同，且都不是主办者（`NOT = { this = scope:hd_nuo_a }`）。
- `clear_saved_scope` 若不确定可用，就改成用 `save_scope_value_as = { name = hd_nuo_named value = 1 }` 作标记，desc/选项用 `exists = scope:hd_nuo_named` 区分。二选一，全文件一致。

## 作用域与演员

`hd_nuo_event_setup_effect` 之后可用：`scope:activity`、`scope:host`（= root）、`scope:hd_nuo_fangxiang`（本场方相氏，可能已死，用前查 `is_alive = yes`）、`scope:hd_nuo_leader`（实际领唱者，可能就是主办者）。

immediate 里选人用（依赖 scope:activity / scope:host）：
- `hd_nuo_actor_trigger` 在场、成年、存活、非主办者、非方相氏、未囚禁
- `hd_nuo_official_trigger` 上面 + 主办者的内阁 / 宫廷职位 / 封臣
- `hd_nuo_powerful_guest_trigger` 上面 + 统治者 / 封臣 / 威望等级≥2
- `hd_nuo_learning_educated_trigger` 学识教育
- 中常侍：`scope:host = { random_court_position_holder = { type = chief_eunuch_court_position limit = { hd_nuo_actor_trigger = yes } save_scope_as = … } }`
- 祭酒（傩仪学识内阁）：`scope:host = { random_councillor = { limit = { has_council_position = councillor_court_chaplain hd_nuo_actor_trigger = yes } save_scope_as = … } }`

**触发块**（`trigger = {}` 里还没有 scope:activity，root = 主办者）用 ev 版：
- `involved_activity = { any_attending_character = { hd_nuo_ev_official_trigger = yes } }`
- `hd_nuo_ev_actor_trigger` / `hd_nuo_ev_official_trigger` / `hd_nuo_ev_powerful_guest_trigger`
- `hd_nuo_ev_fangxiang_alive_trigger = yes` 方相氏存活
- `hd_nuo_host_is_leader_trigger = yes` 主办者就是领唱者
- `hd_nuo_at_luoyang_trigger = yes` 首都是真实洛阳（只有这时才提雒水、端门；否则文本写宫门、城门、水滨）
- `hd_nuo_core_done_trigger = { CORE = expel }` 本阶段核心已完成

## 效果（选项里用）

| 策划写法 | 脚本 |
|---|---|
| 成功度 +5/+10/+15/+25 | `hd_nuo_score_up_effect = { VALUE = 5 }`（VALUE 只能 5/10/15/25） |
| 成功度 −5/−10/−15/−25 | `hd_nuo_score_down_effect = { VALUE = 5 }` |
| 消耗 N 金币 | `hd_nuo_pay_gold_effect = { AMOUNT = N }` |
| 资金至少 N 金币（选项门槛） | `trigger = { … gold >= N }` + `show_as_unavailable = { <除金币外的其余条件> }` |
| 压力 +N / 减少 N 压力 | `add_stress = N` / `add_stress = -N`（作用于 root） |
| 威望 ±N | `add_prestige = N` / `add_prestige = -N` |
| X 好感 +N | `scope:x = { add_opinion = { target = root modifier = pleased_opinion opinion = N } }`（感激类可用 grateful_opinion，敬重类 respect_opinion） |
| X 好感 −N | `scope:x = { add_opinion = { target = root modifier = disappointed_opinion opinion = -N } }`（恼怒类可用 annoyed_opinion，愤怒 angry_opinion） |
| 傩仪：主办县民众好感 ±N（1 年） | `hd_nuo_popular_up_effect = { VALUE = 5 }` / `hd_nuo_popular_down_effect = { VALUE = 10 }`（VALUE 只能 5/10；框架累计后结算时给一个夹到 ±10 的 1 年修正，**不要**自己 add_county_modifier） |
| 状态：大傩 3001 第二选项只两巡 | `scope:activity = { set_variable = { name = hd_nuo_dance_shortened value = 1 } }` |
| 状态：大傩 4004 第二选项保留余炭 | `scope:activity = { set_variable = { name = hd_nuo_ember_taken value = 1 } }` |

性格解锁：`trigger = { has_trait = just }`；单一特质另写 `trait = just`（选项显示特质图标）；“A 或 B”写 `OR = { has_trait = a has_trait = b }`，不写 trait 行。特质键以 JSON 括号里的英文为准，写前在原版 `common/traits` 里确认存在（诗人是 `lifestyle_poet`）。

可选技能检定（策划写“检定”且未给固定概率）：二分成功/失败，按技能档 0–7:25%、8–13:45%、14–19:65%、≥20:80%：
```
random_list = {
	25 = {
		modifier = { add = 20 scope:x.diplomacy >= 8 }
		modifier = { add = 20 scope:x.diplomacy >= 14 }
		modifier = { add = 15 scope:x.diplomacy >= 20 }
		# 成功
	}
	75 = {
		modifier = { add = -20 scope:x.diplomacy >= 8 }
		modifier = { add = -20 scope:x.diplomacy >= 14 }
		modifier = { add = -15 scope:x.diplomacy >= 20 }
		# 失败
	}
}
```
若在 `modifier` 里写 `scope:x.diplomacy >= 8` 不确定合法，就写 `scope:x = { diplomacy >= 8 }`。策划写明 50% 或 75% 的，直接用固定权重。检定结果要让玩家看到：成功/失败分支各放 `send_interface_toast` 或 `custom_tooltip`，本地化写明结果。

AI：每个选项写 `ai_chance = { base = 10 }`；性格选项可按性格加权，例如 `modifier = { add = 20 has_trait = just }`。

## 辟邪（大傩 5001–5005）

- 进入辟邪时主办者已在 `hd_nuo.0150` 选了普赐方案并按名单预付。判断：`hd_nuo_gift_mode_is_trigger = { MODE = none }`（peach / reed / both）。
- 事件承诺新增礼物：选项 trigger 先查 `hd_nuo_can_promise_gift_trigger = { WHO = scope:x ITEM = peach }`（未登记且金币够），效果 `hd_nuo_promise_gift_effect = { WHO = scope:x ITEM = peach BONUS = 10 }`（立即预付 50/30 金，`BONUS` = 交付后才兑现的额外好感，没有写 0）。
- 代家人领受（5004 病亲，不在场）：`hd_nuo_promise_remote_gift_effect = { WHO = scope:relative ITEM = reed BONUS = 0 }`；病亲不得到活动结算。
- 工钱、照护等非宝物额外支出：`hd_nuo_gift_extra_cost_effect = { AMOUNT = 10 }`（已执行的劳务不退）。
- 已登记查询：`hd_nuo_gift_registered_trigger = { WHO = scope:x ITEM = peach }`。已有同物时不允许再承诺，改显示免费的“保持原方案”选项。
- 事件里不要创建宝物；第 9 日 `hd_nuo.0105` 统一交付、退还失效名额。
- 每个赠礼事件都要保留至少一个免费通用选项。

## 本地化

- 每个代理两个文件：`localization/simp_chinese/<名>_l_simp_chinese.yml`、`localization/english/<名>_l_english.yml`，UTF-8 带 BOM，首行 `l_simp_chinese:` / `l_english:`，键行缩进一个空格：` hd_nuo_imperial.1001.t:0 "礼册里的空名"`。
- 键名：`.t` 标题；`.desc` 具名正文；`.desc_generic` 通用；`.desc_hostlead` 主办者领唱；`.desc_none` 不普赐；选项 `.a .b .c .d`（具名）`.ga .gb .gc .gd`（通用）`.ha …`（主办者领唱）`.na …`（不普赐）；检定结果 `.a.success` / `.a.failure` 之类。
- 中文正文、选项**照抄策划原文**，不改写；段落换行写 `\n\n`。若原文提到“朕”而事件在傩仪（地方）里用，按原文保留——傩仪原文本来就不用朕。
- 字符串里不能有半角双引号 `"`（原文用全角 “ ”，保留）、不能有 `$`、`[`、`]`、`#`、`§`。
- 英文：自己翻译，文学性的第二人称/第一人称与原文一致（原文是第一人称“我”，英文用 “I”）；称谓用汉代译名（Fangxiang, Zhenzi, the Palace Attendant-in-Ordinary 中常侍, Chaplain 祭酒…）；英文同样不能有半角双引号，引语用 ‘ ’ 或 “ ”。
- 文本里如要显示具名角色名字，可用 `[hd_nuo_a.GetShortUIName]`，但不是必须；不确定就别用。

## 报告

做完后报告：文件清单；每条事件的变体与演员选择方式；把策划里没法照做、或你自行决定的地方逐条列出（自拟项）；框架接口缺口。
