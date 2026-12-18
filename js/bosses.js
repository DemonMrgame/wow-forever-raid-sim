'use strict';

/**
 * WoW Forever：海加尔山顶峰（Hyjal Summit）全 13 Boss 真实机制与流程脚本
 * #1–#8 严格按 Method.gg 官方攻略与站位图实现；#9–#13 按 NGA 实测最优解 (tid=48095369) 实现
 */
window.HYJAL_BOSSES = [
  {
    id: 'bandalar',
    index: 1,
    tankCount: 3,
    name: 'Bandalar',
    cnName: '班达拉尔（老鹿）',
    wing: '推荐#1 · 入口门神',
    arenaTheme: 'forest_stone',
    spriteType: 'bandalar',
    winHpPct: 0,
    hasInterrupt: false,
    hasDispel: true,
    hasTankSwap: false,
    summary: 'Method标准打法：主T 12点背对人群抗【狂野挥砍】；副T接【自然之力】树人拉到近战身后顺劈；远程/治疗下半场分散 >10 码；【纠缠根须】定身 5 人 9 秒，在苍穹之怒前 3-5 秒秒驱，近战中【苍穹之怒】6 秒内跑进 10点/2点白色分散区！',
    flowSteps: ['自然之力(副T拉树人顺劈)', '纠缠根须(秒驱)+苍穹之怒', '狂野挥砍躲头前', '终轮自然之力+苍穹之怒'],
    tips: [
      '主T站 12 点让 Boss 背对大团，绝不站正面吃【狂野挥砍】(Wild Slash)！',
      '【自然之力】(Force of Nature) 召唤树人，副T【磐石】会聚到近战后方，待仇恨稳定后优先用自动泡泡清理树人！',
      '【纠缠根须】必在【苍穹之怒】前 3-5 秒出现，务必按 [E] 秒驱！中苍穹之怒 6 秒内跑去左上(10点)或右上(2点)分散区 >10 码！'
    ],
    duration: 44,
    script: [
      { t: 2.5, phase: 0, label: 'P1 自然之力 · 树人聚怪', type: 'spawn_adds', addType: 'treant', addName: '树人', count: 4, hp: 3, color: '#22c55e', gate: true, warn: '【自然之力】召唤树人！副坦拉到 Boss 屁股后，优先用泡泡击杀树人！' },
      { t: 10.0, phase: 1, label: '纠缠根须 → 苍穹之怒', type: 'dispel_debuff', targets: ['player', 'melee1', 'melee2', 'melee3', 'heal1'], dur: 9, name: '纠缠根须', icon: '🌿', advice: '3秒后出苍穹之怒！立刻按 [E] 秒驱定身！', safeAnywhere: true },
      { t: 13.5, phase: 1, type: 'spread_bomb', targets: ['player', 'melee1', 'melee3'], dur: 6.0, radius: 74, visualRadius: 112, name: '苍穹之怒', icon: '⚡', advice: '6秒内跑进 10点/2点 分散区 >10 码！' },
      { t: 20.5, phase: 2, label: '狂野挥砍 · 避开头前', type: 'frontal_cone', cast: 1.0, radius: 145, angle: 1.05, name: '狂野挥砍', color: '#ff3b5c', warn: '主T 12点抗正面【狂野挥砍】！切勿走到 Boss 头前！' },
      { t: 26.5, phase: 3, label: '第二轮 · 根须+苍穹+树人', type: 'dispel_debuff', targets: ['player', 'heal2', 'melee2', 'melee3', 'ranged2'], dur: 9, name: '纠缠根须', icon: '🌿', advice: '立刻按 [E] 秒驱根须！', safeAnywhere: true },
      { t: 29.8, phase: 3, type: 'spread_bomb', targets: ['player', 'melee2', 'ranged2'], dur: 6.0, radius: 74, visualRadius: 112, name: '苍穹之怒', icon: '⚡', advice: '立刻分散出 10 码！' },
      { t: 36.5, phase: 3, type: 'spawn_adds', addType: 'treant', addName: '树人', count: 3, hp: 3, color: '#22c55e' }
    ]
  },
  {
    id: 'gloomlurker',
    index: 2,
    tankCount: 3,
    hasMistLurker: true,
    name: 'Old Gloomlurker',
    cnName: '老暮暗潜伏者',
    wing: '推荐#2 · 迷雾沼泽',
    arenaTheme: 'mist_lake',
    spriteType: 'gloomlurker',
    winHpPct: 0,
    fogRadius: 175, // 23码惊悚迷雾视野！
    hasOctagonMarkers: false,
    hasInterrupt: false,
    hasDispel: false,
    hasTankSwap: true,
    summary: '真实迷雾开荒流程：开局 Boss 与 120 万血【浓雾潜伏者】随机隐身在迷雾某处，全团先跟坦克进雾寻怪开怪！接怪后主坦立刻把 Boss 拉到【岸边大树旁背靠树干防击退】；副坦单拉 120 万血浓雾潜伏者不打，但必须【保持在治疗射程内不能离太远】！刷新【遗忘迷雾恐魔】时由三坦进雾找怪并【从 Boss 附近拉开 >30 码】防止触发【复生迷雾】给恐魔自身每秒回 10% 血，同时恐魔持续引导不可断全团 AoE【扭曲痛楚】，大团必须第一时间集火秒杀！',
    flowSteps: ['开局迷雾寻怪 · 找Boss与120万大怪', '背靠大树 + 第1轮恐魔3T拉开速杀', '第2轮恐魔拉开 + 骇人哀嚎', '第3轮双恐魔拉开速杀收尾'],
    tips: [
      '【开局迷雾随机寻怪】：Boss 和 120 万血【浓雾潜伏者】开局随机藏在浓雾中，紧跟坦克扫雾找到他们再接稳开怪！',
      '【背靠大树防击退 + 副坦保治疗】：主坦把 Boss 拉到岸边大树干旁背靠防击退；副坦将 120 万血【浓雾潜伏者】拉在侧翼合适间距（既不贴 Boss 又不超出奶妈射程）！',
      '【复生迷雾 + 扭曲痛楚】：3 轮【遗忘迷雾恐魔】若距 Boss <30 码会触发【复生迷雾】给恐魔自身每秒回 10% 血！三坦立刻拉开 >30 码，且恐魔持续引导不可打断的【扭曲痛楚】全团 AoE，全团第一时间集火速杀！'
    ],
    duration: 54,
    script: [
      { t: 4.0, phase: 1, label: '背靠大树防击退 · 哀伤打击换嘲', type: 'knock_swap', cast: 1.7, name: '哀伤打击(背靠树防击退·换嘲)' },
      { t: 8.0, phase: 1, label: '第1轮 · 恐魔刷在Boss旁(3T拉开!)', type: 'spawn_mist_horror', count: 1, hp: 9, waveNum: 1, nearBoss: true, name: '第1轮·遗忘迷雾恐魔(3T拉离Boss!)' },
      { t: 16.5, phase: 2, label: '哀伤打击换嘲', type: 'knock_swap', cast: 1.7, name: '哀伤打击(背靠树防击退·换嘲)' },
      { t: 20.5, phase: 2, label: '第2轮 · 恐魔刷在Boss旁(3T拉开!)', type: 'spawn_mist_horror', count: 1, hp: 10, waveNum: 2, nearBoss: true, name: '第2轮·遗忘迷雾恐魔(3T拉离Boss!)' },
      { t: 28.5, phase: 2, label: '骇人哀嚎 (30码物理AoE)', type: 'boss_aoe_ring', radius: 175, cast: 2.0, name: '骇人哀嚎(30码物理AoE)', color: '#4ade80' },
      { t: 32.5, phase: 3, label: '终轮哀伤打击换嘲', type: 'knock_swap', cast: 1.7, name: '哀伤打击(背靠树防击退·换嘲)' },
      { t: 36.5, phase: 3, label: '第3轮 · 双恐魔刷在Boss旁(3T拉开!)', type: 'spawn_mist_horror', count: 2, hp: 8, waveNum: 3, nearBoss: true, name: '第3轮·双遗忘迷雾恐魔(3T拉离Boss!)' }
    ]
  },
  {
    id: 'sylvestris',
    index: 3,
    name: 'Sylvestris Dusksong',
    cnName: '希尔维斯翠丝与风暴怨灵',
    wing: '推荐#3 · 角鹰兽区',
    arenaTheme: 'snow_eclipse',
    spriteType: 'sylvestris',
    winHpPct: 0,
    hasNorthPillar: true,
    hasInterrupt: false,
    hasDispel: true,
    hasTankSwap: true,
    summary: '双首领【共享血量】（打女猎手鸟也掉血，打鸟女猎手也掉血！）：P1(100→80%)角鹰兽在天上盘旋，场上只有弓箭手——打T击退立刻换嘲、点名高额伤害分散刷血、躲开【箭雨】；P2(80→60%)女猎手 100% 减伤无敌，角鹰兽从天俯冲落地，全团转火打鸟——应对随机【扑人】(躲圈+奶妈刷血) 与 6-7 人群体【诅咒】(按[E]秒驱)；P3(60→0%)女猎手跃上角鹰兽坐骑合体作战，解除无敌、技能合二为一（带人扑人+群体诅咒+本体箭雨+打T击退换嘲）直至共享血量归零！',
    flowSteps: ['P1 鸟飞天上 · 弓箭手(击退T/点名/箭雨)', 'P2 80% 女猎手100%减伤 · 俯冲打鸟(扑人+诅咒)', 'P3 60% 女猎手上坐骑 · 骑乘角鹰兽合体!', '全技能合二为一压至 0%!'],
    tips: [
      '【双目标共享血量】：女猎手与角鹰兽共用同一血池！P1(100→80%)鸟在天上盘旋，打弓箭手时注意【打T击退】后副坦立刻换嘲、分散应对点名高额伤害、第一时间走开【箭雨】！',
      '【P2(80→60%) 女猎手 100% 减伤转火打鸟】：角鹰兽从天落地后全团转火打鸟！躲开角鹰兽随机【扑人】并由治疗猛刷血，点名 6–7 人【诅咒】立刻按 [E] 秒驱！',
      '【P3(60→0%) 女猎手骑上角鹰兽合体】：打到 60% 女猎手跃上角鹰兽背部并解除减伤，双坦轮换应对【打T击退】，全团同时应对骑乘【扑人】、群体【诅咒】与【箭雨】通关！'
    ],
    duration: 52,
    script: [
      { t: 1.5, phase: 0, label: 'P1 弓箭手(鸟在天上 · 100%→80%)', type: 'sylv_phase', mode: 'p1' },
      { t: 4.0, phase: 0, type: 'knock_swap', cast: 2.2, name: '充能射击(打T击退 · 立刻换嘲!)', warn: '🎯 弓箭手读条【打T击退】！主坦被击退瞬间副坦立刻嘲讽换嘲！' },
      { t: 8.0, phase: 0, type: 'spread_bomb', targets: ['player', 'melee1', 'ranged2'], dur: 4.0, radius: 72, name: '高额点名射击(分散防弹射!)', icon: '🏹', advice: '点名高额伤害！分散站位等治疗刷血！' },
      { t: 12.2, phase: 0, type: 'ground_circles', count: 6, delay: 1.9, radius: 56, isArrowRain: true, name: '箭雨(快躲开!)', color: '#818cf8', warn: '🏹 弓箭手释放【箭雨】！立刻走出地面箭雨范围！' },
      { t: 15.6, phase: 0, type: 'knock_swap', cast: 2.2, name: '充能射击(打T击退 · 立刻换嘲!)' },
      { t: 19.5, phase: 1, label: 'P2 80% 女猎手100%减伤 · 鸟落地转火!', type: 'sylv_phase', mode: 'p2', warn: '🦅 80% 进 P2！弓箭手开启【100%减伤】，角鹰兽从天俯冲落地，全团转火打鸟！' },
      { t: 21.8, phase: 1, type: 'bird_leap', cast: 1.7, radius: 72, randomAlly: true, name: '角鹰兽扑人(躲圈+奶妈刷血!)', warn: '🦅 角鹰兽随机【扑人】！散开躲扑击，治疗立刻刷血！' },
      { t: 25.0, phase: 1, type: 'dispel_debuff', targets: ['player', 'melee1', 'melee2', 'ranged1', 'ranged2', 'ranged3', 'heal2'], dur: 8.5, name: '毁灭诅咒(7人点名·快驱散!)', icon: '💀', advice: '角鹰兽点名 6-7 人诅咒！立刻按 [E] 秒解！', safeAnywhere: true },
      { t: 29.0, phase: 1, type: 'bird_leap', cast: 1.7, radius: 74, name: '角鹰兽扑人(点名玩家 · 快躲!)', warn: '🦅 角鹰兽瞄准你【扑人】！立刻侧移躲开！' },
      { t: 33.5, phase: 2, label: 'P3 60% 女猎手骑上角鹰兽(合体决战!)', type: 'sylv_phase', mode: 'p3', warn: '🦅 60% 进 P3！女猎手跃上【风暴怨灵】坐骑并解除 100% 减伤，技能合二为一（骑乘扑人+诅咒+箭雨+打T击退）！' },
      { t: 36.2, phase: 2, type: 'bird_leap', cast: 1.7, radius: 74, name: 'P3 骑乘扑人(躲开+刷血!)' },
      { t: 39.2, phase: 2, type: 'knock_swap', cast: 2.2, name: 'P3 打T击退(双坦立刻换嘲!)', warn: '🎯 P3【打T击退】！坦克被击退瞬间双坦立刻换嘲！' },
      { t: 42.2, phase: 3, type: 'ground_circles', count: 6, delay: 1.9, radius: 56, isArrowRain: true, name: 'P3 箭雨齐射(快躲开!)', color: '#818cf8', warn: '🏹 P3 本体【箭雨】齐射！立刻移出箭雨范围！' },
      { t: 45.2, phase: 3, type: 'dispel_debuff', targets: ['player', 'melee1', 'melee3', 'ranged1', 'ranged2', 'heal2'], dur: 7.5, name: 'P3 毁灭诅咒(6人·快驱散!)', icon: '💀', advice: '6 人群体诅咒！立刻按 [E] 秒解收尾！', safeAnywhere: true }
    ]
  },
  {
    id: 'gharalis',
    index: 4,
    name: 'Gharalis the Abyssal',
    cnName: '深渊者加拉里斯（鳄鱼）',
    wing: '推荐#4 · 鳄鱼湖泊',
    arenaTheme: 'croc_island',
    spriteType: 'gharalis',
    winHpPct: 0,
    hasWaterRim: true,
    hasInterrupt: false,
    hasDispel: false,
    hasTankSwap: true,
    summary: 'Method完整打法：双T靠水顺时针拉着鳄鱼头绕圈，鱼头横朝坦克；【腐烂唾液】紫圈落在鱼头附近沿途，全水池会在【沸腾尖啸】时变红沸腾约 5 秒（沸水下水即死！）；打死鳄鱼后【卡斯里斯幽灵】现身限时爆发，没压到 40% 会回体复活鳄鱼（叠加不稳定附身+20%易伤）重打，直到把幽灵打到 40% 血飞离战场才算通关！',
    flowSteps: ['P1 顺时针拉鱼头+鱼头紫圈', '全水池沸腾避水+洗瘴气', 'P2 幽灵现身(没到40%重打鳄鱼)', '幽灵压至40%血飞离通关'],
    tips: [
      '开场双坦沿水边顺时针拉着鳄鱼头走，鱼头横着朝向坦克；【腐烂唾液】紫圈主要落在鱼头及走位沿途，顺时针持续拉离紫圈并换嘲【恶毒之咬】！',
      '【沸腾尖啸】会让外圈【整个水池】同时变红沸腾约 5 秒——沸水下水直接烫死！中【恶毒瘴气】务必等全池水变凉变蓝后再下水洗掉！',
      '打死鳄鱼后【卡斯里斯幽灵】现身限时爆发；若时间到幽灵仍高于 40% 血，幽灵会回体复活满血鳄鱼（附带不稳定附身 +20% 易伤）重新循环，直到把幽灵打到 40% 血飞出战场才算通关！'
    ],
    duration: 95,
    script: [
      { t: 2.5, phase: 0, label: 'P1 第1轮 · 顺时针拉鱼头绕圈', type: 'acid_spit', count: 3, delay: 1.9, radius: 48, dur: 22, name: '腐烂唾液(鱼头紫酸池)', warn: '鳄鱼从鱼头喷出【腐烂唾液】紫圈！双坦顺时针拉着鱼头继续往前走！' },
      { t: 6.5, phase: 1, label: '全水池沸腾尖啸 · 严禁下水', type: 'boil_water', cast: 2.0, boilDur: 5.0, name: '沸腾尖啸(全水池沸腾5秒!)', warn: '⚠️ 沸腾尖啸！外圈【整个水池】即将变红沸腾 5 秒，沸水下水即死！' },
      { t: 9.0, phase: 1, type: 'wash_water_debuff', targets: ['player', 'melee2', 'ranged2'], dur: 11.5, name: '恶毒瘴气(-30%速)', icon: '☠️', advice: '全水池正沸腾！等红水变蓝再下水洗瘴气！' },
      { t: 13.5, phase: 1, type: 'acid_spit', count: 3, delay: 1.9, radius: 48, dur: 22, name: '腐烂唾液(鱼头紫酸池)' },
      { t: 16.5, phase: 1, label: '恶毒之咬换坦 · 压死鳄鱼出幽灵', type: 'tank_swap_prompt', dur: 4.0, name: '恶毒之咬(重流血!)', icon: '🦷', advice: '重物理流血！双坦顺时针换嘲（可按Q配合）' }
    ]
  },
  {
    id: 'ancient_decay',
    index: 5,
    tankCount: 3,
    name: 'Ancient of Decay',
    cnName: '腐朽古树',
    wing: '推荐#5 · 腐朽密林',
    arenaTheme: 'decay_woods',
    spriteType: 'decay_tree',
    winHpPct: 0,
    hasInterrupt: false,
    hasDispel: true,
    hasTankSwap: true,
    summary: 'Method标准打法：双T 12点每 1-2 层【腐烂吐息】换嘲；大团紧叠 Boss 身后；中【真菌感染】必须沿左箭头跑到左侧指定区再按 [E] 驱散排蘑菇；7秒【腐烂】全团抱紧沿右箭头缓步推进至干净空地！',
    flowSteps: ['真菌感染→左侧排蘑菇', '腐烂吐息 1-2层换坦', '7秒腐烂→右侧缓步推进', '终轮排菇+腐烂击败'],
    tips: [
      '中【真菌感染】(Mycosis) 绝不原地驱散！先沿白箭头跑到【左侧真菌驱散区】再按 [E] 驱散，把【孢子疤痕】蘑菇全部排在左侧，切勿堵住右侧通道！',
      'Boss 读条 7 秒【腐烂】(Putrefaction) 时脚下连续刷爆菇：跟队友紧贴成一团，沿【右侧腐烂推进路线】小步缓行，不要乱冲乱跑！',
      '主/副T在 12 点背对大团并按 1-2 层【腐烂吐息】(-25%治疗) 换嘲，切勿站 Boss 头前！'
    ],
    duration: 46,
    script: [
      { t: 3.0, phase: 0, label: 'P1 真菌感染(左侧排菇)', type: 'edge_dispel', targets: ['player', 'ranged1'], dur: 9, radius: 46, name: '真菌感染', icon: '🍄', advice: '先跑到【左侧真菌驱散区】再按 [E] 驱散！', patchName: '孢子蘑菇', patchColor: '#b91c1c', methodSide: 'left' },
      { t: 11.0, phase: 1, label: '腐烂吐息(1-2层换坦)', type: 'frontal_cone', cast: 1.6, radius: 145, angle: 0.95, name: '腐烂吐息(-25%治疗)', color: '#84cc16', swapHint: true },
      { t: 16.5, phase: 2, label: '7秒腐烂 · 沿右箭头推进', type: 'putrefaction_move', dur: 7.0, name: '腐烂', warn: 'Boss 读条 7 秒【腐烂】！跟大团抱紧沿右侧白箭头小步推进，躲开脚下爆菇！' },
      { t: 27.5, phase: 3, label: '第二波真菌排左', type: 'edge_dispel', targets: ['player', 'melee2', 'ranged2'], dur: 9, radius: 46, name: '真菌感染', icon: '🍄', advice: '沿左箭头去左侧驱散，留干净右侧路！', patchName: '孢子蘑菇', patchColor: '#b91c1c', methodSide: 'left' },
      { t: 35.5, phase: 3, label: '终轮腐烂推进击败', type: 'putrefaction_move', dur: 7.0, name: '腐烂', warn: '最后一次【腐烂】！全团沿干净通道小步移动！' }
    ]
  },
  {
    id: 'battalion',
    index: 6,
    tankCount: 3,
    name: 'Time-Lost Battalion',
    cnName: '迷时军团（三首领轮换）',
    wing: '推荐#6 · 迷时废墟',
    arenaTheme: 'ruin_camp',
    spriteType: 'battalion',
    winHpPct: 0,
    hasInterrupt: false,
    hasDispel: true,
    hasTankSwap: true,
    hasBattalionTrio: true,
    summary: 'Method三首领轮换(第一轮100%→40%：每个Boss降到40%前下一个Boss提前解锁由另一坦克嘲讽拉住，40%旧Boss休眠不可攻击；第二轮40%→0%同第一轮：蝴蝶40%休眠后恶魔猎手先激活，接近死亡时石头人提前解锁嘲讽，石头人接近死亡时蝴蝶最后解锁完成收割！) + 三坦主动接怪聚怪！',
    flowSteps: ['一轮 瓦洛里安→提前解锁石头人', '一轮 巴萨图斯→提前解锁蝴蝶', '一轮 阿斯特蕾亚(破盾球)→唤醒DH', '二轮 DH→石头→蝴蝶 顺次收割'],
    tips: [
      '两轮严格同顺位提前解锁：无论第一轮（100%→40%）还是第二轮（40%→0%），每当当前 Boss 快到 40%（二轮快死）前，下一位 Boss 都会提前一小会解锁，必须由另一名空闲坦克立刻嘲讽拉稳！',
      '第一轮阿斯特蕾亚（蝴蝶）血量压到 40% 后立即休眠不可攻击，第二轮由【恶魔猎手·瓦洛里安】率先激活（40%→0%），直到恶魔猎手接近死亡时石头人【巴萨图斯】才提前解锁，最后蝴蝶收尾！',
      '【瓦洛里安】左上留邪能火+驱邪能薪火+变身10码分散；【巴萨图斯】防雪崩冲击波击飞+按 [E] 解山脉诅咒+横躲巨石；【阿斯特蕾亚】注意相位撕裂换坦炸团+奥术绽放出人群驱散+棱彩之盾全团高频奥术脉冲秒破盾！'
    ],
    duration: 72,
    script: [
      { t: 1.5, phase: 0, label: 'P1 瓦洛里安 (100%→40%)', type: 'battalion_stage', active: 0, cycle: 1, stageEnd: 21.0, name: '瓦洛里安激活' },
      { t: 3.5, phase: 0, type: 'fel_trail', dur: 5.5, name: '混沌烙印(左上风筝邪能火)', warn: 'Tank 1 沿白箭头将瓦洛里安拉向左上排【邪能绿火】！三坦准备接西南弓手小怪！' },
      { t: 6.0, phase: 0, type: 'spawn_adds', addType: 'archer', addName: '弓手/女猎手小怪', count: 3, hp: 2, color: '#a855f7', spawnPos: 'sw', warn: '西南角刷出【弓手/女猎手】！三坦主动冲去接怪聚拢，DPS 集火清理！' },
      { t: 10.5, phase: 0, type: 'dispel_debuff', targets: ['player', 'melee1', 'ranged1', 'heal2'], dur: 7, name: '邪能薪火(范围火伤)', icon: '🔥', advice: '魔法燃烧伤害周围队友！立刻按 [E] 秒驱！', safeAnywhere: true },
      { t: 13.5, phase: 0, type: 'vaelorian_meta', dur: 5.0, radius: 66, name: '恶魔变形·混沌攻击(10码分散)', warn: '瓦洛里安【恶魔变形】！全团分散 10 码躲混沌飞弹，变回后立刻换嘲！' },
      { t: 17.5, phase: 0, type: 'battalion_wake', wake: 1, cycle: 1, name: '巴萨图斯提前解锁(副坦嘲讽!)', warn: '瓦洛里安接近 40%！【巴萨图斯】提前解锁，副坦立刻嘲讽拉稳，DPS 先把瓦洛里安压到 40% 休眠！' },
      { t: 21.0, phase: 1, label: 'P2 巴萨图斯 (100%→40% · 瓦洛里安休眠)', type: 'battalion_stage', active: 1, cycle: 1, stageEnd: 35.0, name: '巴萨图斯主战(瓦洛里安40%休眠)', warn: '瓦洛里安 40% 休眠无法攻击！转火左岔路【巴萨图斯】，三坦准备接树妖！' },
      { t: 22.8, phase: 1, type: 'avalanche_wave', cast: 1.5, name: '雪崩冲击波(全团击飞!)', warn: '巴萨图斯砸地释放【雪崩冲击波】！全团震荡击飞，注意保持站位！' },
      { t: 23.5, phase: 1, type: 'spawn_adds', addType: 'dryad', addName: '树妖小怪', count: 2, hp: 2, color: '#22c55e', spawnPos: 'se' },
      { t: 25.0, phase: 1, type: 'dispel_debuff', targets: ['player'], dur: 6, name: '山脉诅咒(定身10秒!)', icon: '🪨', advice: '巨石即将到来！立刻按 [E] 解除定身诅咒！', safeAnywhere: true },
      { t: 28.0, phase: 1, type: 'boulder_line', cast: 2.0, width: 60, name: '投掷巨石(正面秒杀!)', warn: '巴萨图斯瞄准正面【投掷巨石】！横向躲开红线！' },
      { t: 31.5, phase: 1, type: 'battalion_wake', wake: 2, cycle: 1, name: '阿斯特蕾亚提前解锁(主坦嘲讽!)', warn: '巴萨图斯接近 40%！【阿斯特蕾亚】提前解锁，空闲主坦立刻嘲讽接稳！' },
      { t: 35.0, phase: 2, label: 'P3 阿斯特蕾亚 (100%→40% · 巴萨图斯休眠)', type: 'battalion_stage', active: 2, cycle: 1, stageEnd: 51.0, name: '阿斯特蕾亚主战(巴萨图斯40%休眠)', warn: '巴萨图斯 40% 休眠无法攻击！转火右岔路【阿斯特蕾亚】，三坦接右侧树人！' },
      { t: 36.2, phase: 2, type: 'phasic_rend', dur: 4.5, stacks: 2, name: '相位撕裂(到期全团爆炸!)', warn: '⚠️ 阿斯特蕾亚对主坦叠加【相位撕裂】！到期将触发全团百分比奥术爆炸，双坦换嘲控层数、治疗稳血！' },
      { t: 36.8, phase: 2, type: 'spawn_adds', addType: 'treant', addName: '树人小怪', count: 2, hp: 2, color: '#4ade80', spawnPos: 'e' },
      { t: 38.5, phase: 2, type: 'edge_dispel', targets: ['player', 'ranged2'], dur: 7.0, radius: 52, name: '奥术绽放(出人群驱散!)', icon: '🌀', advice: '驱散会炸飞附近队友！先跑出大团空地再按 [E] 驱散！', patchName: '奥术爆裂区', patchColor: '#a855f7' },
      { t: 42.0, phase: 2, type: 'prismatic_shield', shieldHp: 4.5, dur: 9, name: '棱彩之盾(全团高频脉冲+紫球·速破盾!)', warn: '阿斯特蕾亚开启【棱彩之盾】！持续高频全团奥术脉冲并环射紫球，立刻全力集火破盾！' },
      { t: 47.5, phase: 2, type: 'battalion_wake', wake: 0, cycle: 2, name: '恶魔猎手提前苏醒(副坦嘲讽!)', warn: '蝴蝶接近 40%！第二轮开启：【恶魔猎手·瓦洛里安】提前解锁，副坦立刻嘲讽接稳！' },
      { t: 51.0, phase: 3, label: '二轮 · 斩杀瓦洛里安(40%→0% · 蝴蝶休眠!)', type: 'battalion_stage', active: 0, cycle: 2, stageEnd: 58.5, name: '二轮：瓦洛里安激活(蝴蝶40%休眠)', warn: '阿斯特蕾亚 40% 休眠无法攻击！优先集火斩杀【瓦洛里安】，石头人保持休眠！' },
      { t: 56.0, phase: 3, type: 'battalion_wake', wake: 1, cycle: 2, name: '石头人提前苏醒(主坦嘲讽!)', warn: '瓦洛里安接近死亡！【石头人·巴萨图斯】提前解锁，主坦立刻嘲讽拉稳，DPS 斩杀瓦洛里安！' },
      { t: 58.5, phase: 3, label: '二轮 · 斩杀巴萨图斯(40%→0%)', type: 'battalion_stage', active: 1, cycle: 2, stageEnd: 66.0, name: '二轮：巴萨图斯激活(瓦洛里安阵亡)', warn: '瓦洛里安阵亡！转火斩杀【巴萨图斯】，注意躲开终局投掷巨石！' },
      { t: 60.5, phase: 3, type: 'boulder_line', cast: 1.8, width: 60, name: '巴萨图斯·终局投掷巨石' },
      { t: 63.5, phase: 3, type: 'battalion_wake', wake: 2, cycle: 2, name: '蝴蝶最后苏醒(副坦嘲讽!)', warn: '巴萨图斯接近死亡！【阿斯特蕾亚】提前解锁，副坦立刻嘲讽接稳，准备收尾！' },
      { t: 66.0, phase: 3, label: '二轮 · 终局斩杀阿斯特蕾亚(40%→0%)', type: 'battalion_stage', active: 2, cycle: 2, stageEnd: 72.0, name: '终局：斩杀阿斯特蕾亚(巴萨图斯阵亡)', warn: '巴萨图斯阵亡！全员全力集火斩杀【阿斯特蕾亚】通关迷时军团！' }
    ]
  },
  {
    id: 'minderel',
    index: 7,
    tankCount: 3,
    name: 'Elder Minderel',
    cnName: '阿拉罗的复苏（长者敏德雷尔）',
    wing: '推荐#7 · 冰封雪原',
    arenaTheme: 'snow_grove',
    spriteType: 'minderel',
    winHpPct: 0,
    hasInterrupt: true, // 真打断：猛禽德鲁伊打白熊！
    hasDispel: true, // P2 棱彩苦痛秒驱！
    hasTankSwap: true, // P2 精灵之火换坦！
    summary: '场地布局：NPC 白熊与无敌 Boss 都在正中央圣坛，左右各有一潭冰湖、湖心小岛上各刷 1 只高血量【月光女祭司骑兵】！P1 长者无敌不能打，治疗把中场白熊奶满 100% 才能进 P2；全团先清左右湖心小岛的双月光骑兵（躲 3-2-1 同步月光炮、套月神之怒 Buff 近战远离）+ 杂毛 + 外圈风筝狂暴狗熊，赶在第 2 只熊前奶满白熊进 P2！P2 中场长者破盾激活，白熊助战昏迷长者，赶在第 2/3 只狗熊刷出前 RUSH 击杀！',
    flowSteps: ['P1 奶白熊+杀双月光骑兵(躲月光炮!)', 'P1 清杂毛+风筝狗熊(2熊前奶满!)', 'P2 白熊满血破盾 · 长者激活!', 'P2 躲旋风/秒驱 · 2-3熊前RUSH!'],
    tips: [
      '【P1 核心·奶满白熊进 P2 + 50% 双骑兵风筝转火】：长者 P1 全程无敌，必须把中场白熊奶满 100% 才能进 P2！开场先压左湖高血量【月光骑兵】至 50% 血，触发【月神之怒】(12秒) 后左坦外圈略微风筝减压、全团立刻转火右骑兵（同步 3-2-1 躲秒杀【月光炮】）！打掉两只大怪后压力骤减！',
      '【P1 杂毛 + 狂暴狗熊风筝】：猛禽杂兵按 [Q] 断【衰弱】防掉白熊血；刷出的【狂暴狗熊】坦克扛不住只能风筝！P1 难点是在第 2 只狗熊刷出前把白熊奶满进 P2（也可左键晕杀狗熊后再进 P2）！',
      '【P2 机制不变 · 赶在多熊前 RUSH】：白熊满血破盾激活长者，白熊会周期性怒吼【昏迷长者】！注意 [E] 秒解【棱彩苦痛】、换坦【精灵之火】、躲折返【旋流之风】，在场上刷出第 2/3 只狂暴狗熊前全力 RUSH 击杀！'
    ],
    duration: 28,
    script: [
      { t: 1.8, phase: 2, label: 'P2 棱彩苦痛(秒驱!)', type: 'dispel_debuff', targets: ['player', 'melee1', 'ranged2'], dur: 7.5, name: '棱彩苦痛(秒解!)', icon: '🌈', advice: '棱彩苦痛！立刻按 [E] 秒解诅咒！', safeAnywhere: true },
      { t: 5.5, phase: 2, label: 'P2 第1只狂暴狗熊(风筝 · 全力RUSH!)', type: 'claw_druid', hp: 17, nonGate: true, bearNum: 1, name: '狂暴狗熊(风筝不扛!)', warn: '🐻 P2 第1只【狂暴狗熊】刷出！坦克风筝，全团在第 2/3 只熊刷出前全力 RUSH 长者！' },
      { t: 9.2, phase: 2, type: 'alaro_stun', dur: 4.8, name: '白熊阿拉罗·群体昏迷长者!', warn: '🐻 白熊阿拉罗咆哮昏迷长者 4.8 秒！趁机爆发全力 RUSH！' },
      { t: 14.0, phase: 3, label: '精灵之火换坦 + 折返旋流之风', type: 'tank_swap_prompt', dur: 4.0, name: '精灵之火(坦克换嘲)', icon: '✨', advice: '双坦自动换嘲精灵之火！' },
      { t: 16.2, phase: 3, type: 'boomerang_cyclone', count: 3, name: '旋流之风(去回两段躲!)', warn: '长者放出【旋流之风】！去和折返两段都要躲开！' },
      { t: 20.5, phase: 3, label: 'P2 第2只狂暴狗熊(快RUSH!)', type: 'claw_druid', hp: 17, nonGate: true, bearNum: 2, name: '狂暴狗熊#2(快RUSH Boss!)', warn: '⚠️ P2 第2只【狂暴狗熊】刷出！别等第3只熊，全力 RUSH 击杀长者！' },
      { t: 23.8, phase: 3, type: 'dispel_debuff', targets: ['player', 'melee2'], dur: 6.5, name: '棱彩苦痛(秒解!)', icon: '🌈', advice: '按 [E] 秒解诅咒，收尾击杀长者！', safeAnywhere: true }
    ]
  },
  {
    id: 'stillwind',
    index: 8,
    name: 'Tracker Stillwind',
    cnName: '追踪者静风',
    wing: '推荐#8 · 冰霜悬崖·T1鞋',
    arenaTheme: 'snow_cliff',
    spriteType: 'stillwind',
    winHpPct: 0,
    hasWind: true,
    hasInterrupt: false,
    hasDispel: false,
    hasTankSwap: true,
    summary: '全程伴随【刺骨寒风】(-10%移速)与头号治疗压力点【锯齿倒钩】(6人12秒重流血)！全团紧贴中场 Boss 背后抱团(避开坦克侧防火焰武装【燃烧之刃】隐藏AoE)，方便秒躲【多重射击】！冰霜武装：刺穿护甲换坦、冰冻之箭 3 秒成型(坦克先带队整体平移)，【呼嚎之风】在中场顶风或踩已触发冰面防坠崖！15% 血触发【狂暴】需全力 RUSH！',
    flowSteps: ['火焰武装 · 多重射击+锯齿倒钩重流血', '冰霜武装 · 刺穿护甲+3秒冰陷阱', '呼嚎之风(踩冰面顶风!)', '15%狂暴 · 多重射击+呼嚎之风RUSH'],
    tips: [
      '视频核心站位：全程有【刺骨寒风】(-10%移速)；全团紧贴中场 Boss 背后抱团（避开坦克脚下【燃烧之刃】隐藏火焰 AoE），看到【多重射击】立刻横向一步闪出！',
      '【头号灭团点·锯齿倒钩 + 冰霜武装】：点名 6 人重流血【锯齿倒钩】(12秒)期间务必零失误、保持在治疗范围内稳血！冰霜武装双坦按【刺穿护甲】换嘲，【冰冻之箭】3 秒后激活，跟坦克整体平移！',
      '【呼嚎之风 + 15% 狂暴】：吹风时保持中场顶风跑或踩【蓝色安全冰面】防坠崖；Boss 血量压至 15% 触发【狂暴】(攻速伤害激增)，留大招全力 RUSH 击杀！'
    ],
    duration: 50,
    script: [
      { t: 2.0, phase: 0, label: 'P1 火焰武装 (刺骨寒风-10%速 · 避坦AoE)', type: 'stillwind_mode', mode: 'fire' },
      { t: 4.0, phase: 0, type: 'frontal_cone', cast: 2.4, radius: 220, angle: 0.9, name: '多重射击(紧贴横躲!)', color: '#f97316', warn: '多重射击瞄准！贴近 Boss 横向快速移出橙色锥形，注意别踩坦克火焰AoE！' },
      { t: 7.5, phase: 0, type: 'serrated_barbs', targets: ['player', 'melee1', 'melee3', 'ranged1', 'ranged2', 'heal2'], dur: 9.0, name: '锯齿倒钩(6人重流血!)', icon: '🩸', advice: '6人高额流血！切勿再吃多重/陷阱，等治疗猛刷！', warn: '🩸 静风释放【锯齿倒钩】！6 名队员中 12 秒重流血，治疗集中点刷，中流血务必零失误！' },
      { t: 11.0, phase: 0, type: 'spread_bomb', targets: ['player', 'melee2'], dur: 4.5, radius: 66, name: '燃烧之刃(火焰溅射)', icon: '🔥', advice: '离大团一步避免火焰溅射队友！' },
      { t: 16.0, phase: 1, label: 'P2 冰霜武装 · 刺穿护甲+冰陷阱', type: 'stillwind_mode', mode: 'frost', warn: '切换【冰霜武装】！刺穿护甲双坦换嘲，冰冻之箭 3 秒后激活，跟坦克整体平移！' },
      { t: 17.5, phase: 1, type: 'tank_swap_prompt', dur: 4.0, name: '刺穿护甲(冰霜换嘲)', icon: '❄️', advice: '双坦自动换嘲刺穿护甲！' },
      { t: 19.5, phase: 1, type: 'frost_traps', count: 3, armDur: 3.0, makeIcePatch: true, name: '冰冻之箭(3秒成型!)', warn: '脚下刷出【冰冻之箭】(3秒后生效)！跟大团一起平移，吹风时站蓝色安全冰面！' },
      { t: 26.5, phase: 2, label: '猫头鹰 · 呼嚎之风(踩冰顶风!)', type: 'owl_howling_wind', cast: 2.6, windDur: 4.0, name: '呼嚎之风', warn: '【呼嚎之风】吹风！在中场站上蓝色【安全冰面】并顶风向前跑防坠崖！' },
      { t: 33.0, phase: 2, type: 'serrated_barbs', targets: ['player', 'melee2', 'ranged1', 'ranged3', 'heal1', 'heal2'], dur: 8.5, name: '锯齿倒钩(二轮重流血!)', icon: '🩸', advice: '二轮重流血！准备迎接 15% 狂暴！' },
      { t: 36.0, phase: 3, label: '终轮 · 火焰多重 + 15%狂暴RUSH!', type: 'stillwind_mode', mode: 'fire' },
      { t: 37.5, phase: 3, type: 'frontal_cone', cast: 2.2, radius: 220, angle: 0.9, name: '多重射击', color: '#f97316' },
      { t: 40.5, phase: 3, type: 'stillwind_enrage', name: '15% 狂暴(攻速伤害暴涨!)', warn: '💢 静风 15% 血触发【狂暴】！攻速与物理伤害暴涨，开爆发全力 RUSH 击杀！' },
      { t: 42.5, phase: 3, type: 'owl_howling_wind', cast: 2.5, windDur: 4.0, name: '终极呼嚎之风', warn: '最后一波呼嚎之风！站冰面顶风撑住狂暴击败静风（掉落宁神射击书）！' }
    ]
  },
  {
    id: 'anara',
    index: 9,
    name: 'Anara Chillwind',
    cnName: '光暗月之女祭司 · 阿娜拉·寒风',
    wing: '推荐#9 · 月蚀圣坛',
    arenaTheme: 'snow_eclipse',
    spriteType: 'anara',
    winHpPct: 0,
    hasBridgeLos: true,
    hasInterrupt: false,
    hasDispel: true,
    hasTankSwap: true,
    summary: '真实光暗双阶段机制：P1(月井由暗变光)起手右外场拉怪——【月光之火】点名主坦 20 码爆炸(双坦换嘲、中火坦跑出大团)；【星界壁垒】开启时全团立刻按 [X] 停手防抽蓝；【星落】在全团每人脚下快照落星(分散 ≥3 码，读条完听 3-2-1 集体顺时针走出各自星圈)；【月光印记】退后场边驱散留星水！月井满光转阶段钻 6 点桥下躲 3 连击退 AOE；P2(月井变暗)转左外场应对【暗影之火】、【暗影壁垒】停手、脚下【星落】，3 人黑洞全部上 6 点桥驱散！P3 月井全暗中场强吸黑洞，拉离至 12 点 RUSH！',
    flowSteps: ['P1 月井变光 · 月光之火换坦+壁垒停手+脚下星落', '月井满光 · 钻6点桥下躲3连击退AOE!', 'P2 月井变暗 · 暗影之火+壁垒停手+上桥放黑洞!', 'P3 月井全暗 · 拉离中场黑洞 · AOE前RUSH!'],
    tips: [
      '【核心修正·星落点每人脚下】：【星落】读条结束瞬间快照在【每名队员各自脚下】，必须保持分散 ≥3 码并听 3-2-1 同步走出各自脚下的星落圈，别踩队友落点！',
      '【两大必知灭团技·坦克20码炸弹 + 壁垒停手盾】：①【月光/暗影之火】点当前主坦 20 码范围爆炸，双坦换嘲且主坦立刻跑出人群，绝不靠近炸弹坦！②【星界/暗影壁垒】开启期间攻击会抽干法力，必须第一时间按 [X] 停手 4.5 秒（盾破自动恢复输出）！',
      '【桥下 vs 上桥 & P3 拉离黑洞 RUSH】：P1【月光印记】退后场边按 [E] 驱散；月井满光 3 连 AOE 全团【钻 6 点桥下】；P2 黑洞【全部上 6 点桥面】驱散！P3 拉离中场黑洞至 12 点外场全力 RUSH！'
    ],
    duration: 64,
    script: [
      { t: 1.5, phase: 0, label: 'P1 月井由暗变光 (1点右外场起手)', type: 'anara_phase', mode: 'lunar', stepIdx: 0 },
      { t: 3.2, phase: 0, type: 'edge_dispel', targets: ['player', 'ranged1', 'melee2', 'ranged3'], dur: 7.2, radius: 44, name: '月光印记(退后场边驱散!)', icon: '🌙', advice: '向大团后方/场边撤离再按 [E] 驱散，留下星性水！', patchName: '星性水', patchColor: '#38bdf8', isCollapsingStar: true, anaraRetreat: true },
      { t: 6.2, phase: 0, type: 'anara_tank_fire', mode: 'lunar', dur: 3.6, radius: 118, name: '月光之火(坦20码炸弹!)', warn: '🔥 主坦中【月光之火】20 码炸弹！副坦秒嘲接稳，主坦跑离人群，切勿靠近炸弹坦！' },
      { t: 10.6, phase: 0, type: 'starfall_dance', cast: 2.7, radius: 46, stepIdx: 1, name: '星落(每人脚下快照 · 3-2-1走!)', warn: '⭐【星落】读条锁定每名玩家脚下！保持 ≥3 码分散，听 3-2-1 读条结束瞬间移出脚下星圈！' },
      { t: 15.2, phase: 0, type: 'anara_bulwark', mode: 'lunar', dur: 4.5, name: '星界壁垒(按X停手防抽蓝!)', warn: '🛡️ 阿娜拉开启【星界壁垒】！攻击会抽干法力，立刻按 [X] 停手 4.5 秒！' },
      { t: 20.5, phase: 0, type: 'starfall_dance', cast: 2.7, radius: 46, stepIdx: 2, name: '星落(每人脚下 · 移向6点桥旁!)', warn: '⭐【星落】读条！3-2-1 同步前移躲开各自脚下星圈，正好推进到 6 点石桥旁准备转 P2！' },
      { t: 26.2, phase: 1, label: '✨ 月井满光 · 转P2 · 3连击退AOE(钻6点桥下!)', type: 'moon_cascade', cast: 2.8, waves: 3, waveInterval: 1.65, name: '满能月井 · 3连击退AOE(钻6点桥下!)', warn: '✨ 中场月亮井已被光明填满！阿娜拉回中场连放【3次全屏击退AOE】，全团立刻钻进【6点石桥下】！' },
      { t: 34.0, phase: 2, label: 'P2 月井由光变暗 (左外场 · 黑洞上6点桥!)', type: 'anara_phase', mode: 'umbral', stepIdx: 3, warn: '🌑 进入 P2！月亮井由光变暗！大团转左外场，注意暗影之火换坦、暗影壁垒按 [X] 停手，中黑洞【全部上 6 点桥】驱散！' },
      { t: 36.0, phase: 2, type: 'edge_dispel', targets: ['player', 'ranged2', 'melee3'], dur: 8.0, radius: 28, isBlackHole: true, onBridgeDrop: true, name: '黑洞印记(全部上6点桥驱散!)', icon: '🌑', advice: '注意是【上桥】！跑上 6 点石桥桥面再按 [E] 驱散放黑洞！', patchName: '暗影黑洞', patchColor: '#7c3aed' },
      { t: 39.2, phase: 2, type: 'anara_tank_fire', mode: 'umbral', dur: 3.6, radius: 118, name: '暗影之火(坦20码炸弹!)', warn: '🌑 主坦中【暗影之火】20 码炸弹！副坦换嘲，远离跑去外场爆炸的坦克！' },
      { t: 43.8, phase: 2, type: 'starfall_dance', cast: 2.7, radius: 46, stepIdx: 4, name: 'P2 星落(每人脚下快照 · 3-2-1走!)', warn: '⭐ P2【星落】锁定每人脚下！分散并听 3-2-1 集体移出脚下星落圈！' },
      { t: 48.2, phase: 2, type: 'anara_bulwark', mode: 'umbral', dur: 4.2, name: '暗影壁垒(按X停手防抽蓝!)', warn: '🛡️ 阿娜拉开启【暗影壁垒】！立刻按 [X] 停手防抽蓝，结束后准备进 P3！' },
      { t: 53.0, phase: 3, label: '🌑 P3 月井全暗 · 拉离黑洞 RUSH!', type: 'anara_singularity', dur: 11.0, name: 'P3 无限黑洞(拉离中场 · AOE前RUSH!)', warn: '🌑 月亮井全暗进 P3！中场出现强吸黑洞，坦克立刻将 Boss 拉离黑洞至 12 点外场，全团在 AOE 死人前全力 RUSH！' }
    ]
  },
  {
    id: 'kathris',
    index: 10,
    name: 'Kathris the Haunted',
    cnName: '鬼影缠身的卡斯里斯',
    wing: '推荐#10 · 大墓穴·T1肩',
    arenaTheme: 'crypt',
    spriteType: 'kathris',
    startHpPct: 40, // 40%血开打！
    winHpPct: 0,
    hasInterrupt: true, // 真打断：尖啸 (Shriek)！
    hasDispel: true, // 真秒驱：折磨心智 (Tortured Mind 诅咒心控)！
    hasTankSwap: true, // 遮蔽箭 (Shrouding Bolt +100%易伤) 每次换嘲！
    summary: 'Method+实战精校(40%起手)：双T换【遮蔽箭】，秒断【尖啸】、秒驱【折磨心智】；三轮灵魂束缚分为【三块顺时针扇形】(6点→7点半→9点)，全团跟着扇形持续顺时针推进（绝不走回头路！），每块扇形内离 Boss 有近有远错开放圈，永久紫水互不重合，落魂后群晕第一时间 A 光！',
    flowSteps: ['40%起手 · 断尖啸+驱心控', '30% 1号扇形·6点 (顺时针·5魂)', '20% 2号扇形·7点半 (顺时针·8魂)', '10% 3号扇形·9点→10点半收尾 (10魂)'],
    tips: [
      '常规三大铁律：①看到蓝色【尖啸】立刻按 [Q] 秒断；②中【折磨心智】按 [E] 秒解防心控；③双T自动换嘲【遮蔽箭】！',
      '【大团全程顺时针跟扇形走】：起手在4点半 → 第1波顺时针进【6点扇形】→ 放完直接顺时针推到6点45待命 → 第2波进【7点半扇形】→ 推到8点半待命 → 第3波进【9点扇形】→ 顺时针去10点半收尾！永不回头踩旧紫水！',
      '【扇形内近/中/远错开放圈】：在当前扇形内离 Boss 有近有远找空位即可，放歪会把永久紫水留在差位拖慢全团输出！'
    ],
    duration: 54,
    hasFearRing: 74,
    script: [
      { t: 3.0, phase: 0, label: '40%起手 · 断尖啸 + 换遮蔽箭', type: 'interrupt_cast', cast: 2.8, name: '尖啸(全团6秒沉默!)', warn: '卡斯里斯读条【尖啸】！立刻按 [Q] 打断！' },
      { t: 7.5, phase: 0, type: 'dispel_debuff', targets: ['melee1', 'ranged1', 'ranged2', 'heal2'], dur: 8, name: '折磨心智(12秒心控)', icon: '🧠', advice: '诅咒不驱会心控！按 [E] 秒解！', safeAnywhere: true },
      { t: 11.5, phase: 0, type: 'tank_swap_prompt', dur: 4.0, name: '遮蔽箭(+100%易伤)', icon: '🌑', advice: '双T自动换嘲（可按Q配合）' },
      { t: 14.5, phase: 0, label: '即将 30% · 提前进【1号扇形·6点】!', type: 'kathris_prewarn', waveIdx: 0, warn: '⚠️ 即将 30% 第 1 波放魂(5魂)！提前靠向【1号扇形(6点)】，扇形内近/中/远错开放圈！' },
      { t: 16.5, phase: 1, label: '30% 第1波 · 1号扇形(6点·5魂)', type: 'soul_tether', waveIdx: 0, count: 5, dropDur: 3.5, hp: 3.0, stunDur: 2.5, name: '30% 1号扇形(5魂·3.5s!)', warn: '🔥 30% 第 1 波(5魂)！3.5 秒内进【1号扇形(6点)】按近/中/远错开放魂，紫水永久不消失！' },
      { t: 28.5, phase: 2, label: '20% 尖啸 + 准备进【2号扇形·7点半】', type: 'interrupt_cast', cast: 2.6, name: '尖啸(全团6秒沉默!)', warn: '再次读条【尖啸】！按 [Q] 秒断，准备第 2 波进【2号扇形(7点半)】！' },
      { t: 31.5, phase: 2, type: 'kathris_prewarn', waveIdx: 1, warn: '⚠️ 即将 20% 第 2 波放魂(8魂)！避开 1 号扇形紫水，提前进【2号扇形(7点半)】！' },
      { t: 33.5, phase: 2, label: '20% 第2波 · 2号扇形(7点半·8魂)', type: 'soul_tether', waveIdx: 1, count: 8, dropDur: 3.6, hp: 2.4, stunDur: 2.8, name: '20% 2号扇形(8魂·3.6s!)', warn: '🔥 20% 第 2 波(8魂)！3.6 秒进【2号扇形(7点半)】近/中/远错开放圈，严禁与 1 号扇形重合！' },
      { t: 44.5, phase: 3, label: '10% 驱心控 + 准备进【3号扇形·9点】', type: 'dispel_debuff', targets: ['heal1'], dur: 7, name: '折磨心智(心控)', icon: '🧠', advice: '秒解治疗防倒团！按 [E]', safeAnywhere: true },
      { t: 45.5, phase: 3, type: 'kathris_prewarn', waveIdx: 2, warn: '⚠️ 即将 10% 最终波放魂(10魂)！避开前两块扇形紫水，提前进【3号扇形(9点)】！' },
      { t: 47.5, phase: 3, label: '10% 终局第3波 · 3号扇形(9点·10魂!)', type: 'soul_tether', waveIdx: 2, count: 10, dropDur: 3.8, hp: 2.0, stunDur: 3.2, name: '10% 3号扇形(10魂·3.8s!)', warn: '🔥 10% 最终波(10魂)！3.8 秒进【3号扇形(9点)】近/中/远错开放魂，群晕第一时间全部 A 掉！' }
    ]
  },
  {
    id: 'council',
    index: 11,
    tankCount: 3,
    rangedTanks: true,
    name: 'Council of Thorns',
    cnName: '荆棘议会（四德鲁伊）',
    wing: '根须尖塔 1号',
    arenaTheme: 'rootspire_pillars',
    spriteType: 'council',
    winHpPct: 0,
    hasPillars: true,
    hasCouncilFour: true, // OXM 4角隔离 + 远程风筝控制坦！
    hasInterrupt: true, // 真打断：梅芙·语风 宁静！
    hasDispel: true, // 群体虫群(毒) & 月火术(驱完走开奥术虚弱池)
    hasTankSwap: false,
    summary: '真实四角分离 + 树皮转火 + 树人只控不杀：西南梅芙(按Q秒断宁静)、东南贝林拉在【石柱后卡咆哮视角】+猎人宁神射击驱猛虎之怒、西北星歌由远程坦拉出20码光环(秒驱月火/虫群)、东侧森达瑞尔放30秒飓风全团逆时针向北轮转 + 每20秒给随机 Boss 套【树皮术(75%减伤)】必须立刻左键转火无盾 Boss + 召唤树人【只控不杀】由副坦减速风筝！',
    flowSteps: ['四角分离+飓风向北+树皮术75%减伤转火', '按Q断梅芙宁静+猎人宁神贝林', '秒驱虫群+月火术+树皮二次转火', '树人只控不杀+二断宁静通关'],
    tips: [
      '4 位德鲁伊共享血池且自带 20 码光环必须四角分离：西南梅芙、东南贝林（卡石柱防强化咆哮+猎人宁神驱猛虎之怒）、西北星歌（远程法系坦）、东侧森达瑞尔！',
      '【树皮术转火 + 树人只控不杀】：森达瑞尔会周期给随机 Boss 套【树皮术 (75% 减伤)】，立刻【鼠标左键点击其他无盾 Boss】转火！森达瑞尔召唤的【树人不要击杀】，交由副坦与冰法/猎人全程减速控场风筝！',
      '【飓风 + 打断 + 驱散】：30 秒绿【飓风】沿东→北逆时针轮转；蓝色【梅芙·宁静】立刻按 [Q] 秒断；【群体虫群】按 [E] 秒解毒；【月火术】按 [E] 驱散后迅速走出【奥术虚弱池】！'
    ],
    duration: 52,
    script: [
      { t: 3.0, phase: 0, label: '东侧森达瑞尔 · 飓风向北轮转!', type: 'council_hurricane', dur: 14, radius: 135, name: '飓风(向北轮转躲绿圈!)', warn: '东侧刷出 30 秒致命【飓风】！立刻离开绿风暴，跟大团逆时针向北移动！' },
      { t: 6.0, phase: 0, type: 'council_barkskin', nodeIdx: 2, dur: 10.0, name: '树皮术(75%减伤·立刻转火!)', warn: '🛡️ 森达瑞尔给自己套上【树皮术 (75% 减伤)】！立刻鼠标左键点选其他无盾 Boss 转火！' },
      { t: 8.5, phase: 1, label: '西南梅芙读条宁静 + 贝林猛虎之怒!', type: 'interrupt_cast', cast: 2.5, name: '梅芙·宁静(必按Q秒断!)', warn: '西南角梅芙读条【宁静】！立刻按 [Q] 秒断（猎人同步宁神射击驱贝林）！' },
      { t: 13.5, phase: 1, type: 'council_tranq', name: '猎人宁神射击 → 贝林猛虎之怒' },
      { t: 16.5, phase: 1, type: 'dispel_debuff', targets: ['player', 'melee1', 'ranged1', 'ranged2'], dur: 8, name: '群体虫群(毒)', icon: '🦟', advice: '10人中毒！立刻按 [E] 秒解毒！', safeAnywhere: true },
      { t: 23.0, phase: 2, label: '西北星歌星涌(躲石柱LoS!) + 月火术', type: 'starsong_los', cast: 2.5, name: '星歌夫人·星涌术', warn: '西北星歌夫人读条星涌！立刻躲到【灰色石柱】后面卡视野！' },
      { t: 26.5, phase: 2, type: 'council_barkskin', nodeIdx: 1, dur: 10.0, name: '树皮术(贝林75%减伤·转火!)', warn: '🛡️ 东南贝林获得【树皮术 (75% 减伤)】！保持输出其他无盾德鲁伊！' },
      { t: 28.5, phase: 2, type: 'edge_dispel', targets: ['player', 'ranged2'], dur: 8, radius: 48, name: '月火术(留奥术虚弱池)', icon: '✨', advice: '按 [E] 驱散后趁 1.8 秒缓冲立刻走出【奥术虚弱池】！', patchName: '奥术虚弱池', patchColor: '#a855f7' },
      { t: 35.0, phase: 3, label: '森达瑞尔树人(只控不杀!) + 二断宁静', type: 'spawn_adds', addType: 'treant', addName: '自然之力树人(只控不杀!)', count: 4, hp: 2.6, doNotKill: true, color: '#4ade80', warn: '森达瑞尔召唤树人！【不要击杀树人】，由副坦与远程全程减速控场风筝，全团继续猛打无盾 Boss！' },
      { t: 43.0, phase: 3, type: 'interrupt_cast', cast: 2.4, name: '梅芙·宁静(终局秒断!)', warn: '梅芙再次读条【宁静】！按 [Q] 秒断击溃议会！' }
    ]
  },
  {
    id: 'nythus',
    index: 12,
    name: 'Nythus the Dreambound',
    cnName: '缚梦者尼苏斯',
    wing: '根须尖塔 2号',
    arenaTheme: 'rootspire_nythus',
    spriteType: 'nythus',
    winHpPct: 10, // 打到 10% 血通关！
    hasInterrupt: false,
    hasDispel: false,
    hasTankSwap: true,
    summary: '视频打法(压至10%通关)：双T在场地外缘背对大团 2 层【凋零吐息】换嘲；3 名远程在外圈大分散吃【翡翠闪电】防连锁；第一优先打碎【碾压荆棘】(坦克也可能被缠!)；100能量击退+全团【+15%急速/+1000%回蓝】→ 紧接 10 秒昏迷 200% 易伤猛压至 10%！',
    flowSteps: ['P1 2层吐息换坦+远程分散吃闪电', '优先救坦克/队友【碾压荆棘】', 'P2 100能量击退+全团急速爆发!', 'P3 10秒昏迷200%易伤压至10%'],
    tips: [
      '双坦在场地右侧外缘拉背对大团并按 2 层【凋零吐息】换嘲；3 名橙色远程在外围大分散分担【翡翠闪电】，切勿与远程紧贴防连锁弹跳！',
      '【碾压荆棘】是最高优先级目标（连当前主坦都可能被缠住！），被缠住也能自动打自己的藤蔓，全员集火秒救！',
      '100 能量【梦境涌动】会轻微击退全团并赋予 30 秒【+15%急速 & +1000%回蓝】（你的泡泡射速大幅提升！），随后尼苏斯昏迷 10 秒承受 200% 双倍伤害，全力压至 10% 过关！'
    ],
    duration: 50,
    script: [
      { t: 3.5, phase: 0, label: 'P1 2层凋零吐息 + 翡翠闪电分散', type: 'frontal_cone', cast: 1.8, radius: 205, angle: 0.9, name: '凋零吐息(2层换坦)', color: '#f97316', swapHint: true },
      { t: 8.5, phase: 0, type: 'emerald_lightning_bait', cast: 2.0, chainRange: 95, name: '翡翠闪电(远离外围远程!)', warn: '【翡翠闪电】锁定外围分散的 3 名远程！大团切勿靠近外围远程防连锁弹跳！' },
      { t: 15.0, phase: 1, label: '碾压荆棘(快救坦克与队友!)', type: 'spawn_adds', addType: 'bramble', addName: '碾压荆棘', count: 3, hp: 2.5, gate: true, color: '#22c55e', warn: '主坦与队友被【碾压荆棘】缠住！最高优先级打碎藤蔓救人！' },
      { t: 23.0, phase: 1, type: 'emerald_lightning_bait', cast: 2.0, chainRange: 95, name: '翡翠闪电(二连)' },
      { t: 29.0, phase: 2, label: 'P2 100能量击退 + 全团+15%急速!', type: 'nythus_dream', pulseDur: 7.5, vulnDur: 11.0, warn: '⚡ 100 能量【梦境涌动】击退！全团获得 +15% 急速与无限蓝，7.5 秒后进入 10 秒昏迷 200% 易伤！' },
      { t: 39.5, phase: 3, label: 'P3 10秒昏迷 200% 易伤爆发压至10%!', type: 'spawn_adds', addType: 'bramble', addName: '碾压荆棘', count: 2, hp: 2.4, color: '#22c55e', warn: '✨ 尼苏斯昏迷 200% 易伤！全员急速泡泡猛压至 10% 血通关！' }
    ]
  },
  {
    id: 'wild_king',
    index: 13,
    tankCount: 3,
    name: 'The Wild King',
    cnName: '荒野之王 瓦德鲁斯·黑棘',
    wing: '梦境之巅 尾王',
    arenaTheme: 'dream_canopy',
    spriteType: 'wild_king',
    winHpPct: 0,
    hasInterrupt: false,
    hasDispel: true, // 驱散惊惧尖啸(恐惧) & 蜘蛛恶毒(毒)
    hasTankSwap: true, // 重度撕裂(1250/2s流血 -50%治疗) 3坦换嘲！
    summary: '视频终极机制(3坦+萨满根基图腾)：Boss拉中场！P1渡鸦(抱团驱恐惧+重度撕裂换坦) → 85%天穹陨落+雷霆蜥蜴(分散躲冲锋+孤立坦吃闪电链配根基图腾) → 蜘蛛(抱团破丝茧+驱毒) → 65%万灵之召(红蓝连线点名荒野之灵：绝不贪输出、远离场边、把灵魂穿过Boss顺劈!) → 45% P2野性形态 + 3大绿圈【同化】(踩中立刻给Boss回血!)',
    flowSteps: ['P1 渡鸦(驱恐惧)+蜥蜴(根基图腾/躲冲锋)', 'P1 蜘蛛(抱团破丝茧+驱毒)', '65% 万灵之召(红蓝连线灵魂穿Boss!)', '45% P2 野性形态(躲3大回血同化圈!)'],
    tips: [
      '65%【万灵之召】(Convoke the Spirits) 5 大铁律：①被红蓝射线锁定的玩家绝不贪输出，第一时间拉开大距离；②时刻盯紧脚下连线；③把【荒野之灵】路线引向穿过 Boss 让近战顺劈；④远程第一时间挂伤害；⑤绝不贴最外圈场边，防止灵魂贴脸刷新瞬间炸 10 码团灭！',
      '【雷霆蜥蜴】与 P2 坦克组配有【⚡ 根基图腾】吸收闪电链，且全员绝不贴近孤立主坦；【渡鸦】与【蜘蛛】形态全团抱紧 Boss 方便驱恐惧/破丝茧！',
      '45% P2【野性形态】刷出 3 个超大绿色【同化】(Assimilation) 圈——踩中不仅高伤还会【给 Boss 大量回血】，必须秒躲！'
    ],
    duration: 64,
    script: [
      { t: 2.0, phase: 0, label: 'P1 渡鸦形态 (中场抱团驱恐惧)', type: 'wk_form', form: 'raven', warn: '渡鸦形态！Boss 拉中场全团抱紧，准备按 [E] 秒驱 5 人恐惧！' },
      { t: 4.5, phase: 0, type: 'dispel_debuff', targets: ['player', 'melee1', 'ranged1', 'ranged2'], dur: 7, isFear: true, name: '惊惧尖啸(恐惧)', icon: '😱', advice: '按 [E] 秒驱恐惧（或战栗图腾）！', safeAnywhere: true },
      { t: 9.0, phase: 0, type: 'tank_swap_prompt', dur: 4.5, name: '重度撕裂(-50%治疗!)', icon: '🩸', advice: '1250/2s重流血-50%治疗！3坦自动换嘲' },
      { t: 13.5, phase: 0, label: '85% 天穹陨落 · 雷霆蜥蜴(分散+根基图腾)', type: 'wk_form', form: 'lizard', warn: '85% 开启【天穹陨落】，切换【雷霆蜥蜴】！远离孤立主坦，冲锋立刻撤出 15 码！' },
      { t: 16.5, phase: 0, type: 'tank_chain_lightning', cast: 2.0, tankSafeR: 135, name: '闪电链(根基图腾/远离主坦!)', warn: '闪电链锁定北侧孤立主坦（根基图腾护坦）！绝不要靠近主坦 15 码内！' },
      { t: 21.5, phase: 0, type: 'lizard_charge_slam', cast: 2.8, radius: 135, name: '冲锋·野蛮猛击(撤15码!)', warn: '雷霆蜥蜴冲锋落地读条【野蛮猛击】！立刻撤出 15 码大红圈！' },
      { t: 28.0, phase: 1, label: '蜘蛛形态 (中场抱团破丝茧+驱毒)', type: 'wk_form', form: 'spider', warn: '切换【蜘蛛形态】！全团回到 Boss 脚下抱团，速破【丝质坟墓】+ 秒驱剧毒！' },
      { t: 31.0, phase: 1, type: 'spawn_adds', addType: 'silken_tomb', addName: '丝质坟墓(5茧速破!)', count: 3, hp: 2.6, gate: true, color: '#f8fafc', warn: '队友被困【丝质坟墓】！全团抱团泡泡瞬间打爆救人！' },
      { t: 35.0, phase: 1, type: 'dispel_debuff', targets: ['player', 'heal1', 'melee2'], dur: 8, name: '恶毒(剧毒)', icon: '☠️', advice: '立刻按 [E] 秒驱蜘蛛剧毒！', safeAnywhere: true },
      { t: 40.5, phase: 2, label: '65% 万灵之召 · 荒野之灵(红蓝连线!)', type: 'wk_spirits_start', count: 2, hp: 3.6, warn: '65%【万灵之召】！红蓝射线锁定目标——远离场边、零碰身，顺势把灵魂引过 Boss 顺劈！' },
      { t: 49.5, phase: 3, label: '45% P2 野性形态 · 3大回血同化圈!', type: 'wk_form', form: 'wild', warn: '45% 进入【P2 野性形态】！立刻躲开 3 个超大绿色【同化】圈（踩中会给 Boss 回血！）' },
      { t: 51.5, phase: 3, type: 'assimilation_pool', count: 3, radius: 74, dur: 18, name: '同化(踩中回血!)', warn: '⚠️ 刷出 3 个超大绿色【同化】圈！立刻离开，绝不能踩中给尾王回血！' },
      { t: 55.0, phase: 3, type: 'tank_chain_lightning', cast: 2.0, tankSafeR: 135, name: 'P2 闪电链(远离主坦!)' },
      { t: 58.5, phase: 3, type: 'wk_spirits_start', count: 2, hp: 3.4, warn: '最后两只【荒野之灵】！零碰身引过 Boss 集火斩杀荒野之王！' }
    ]
  }
];

// Authentic WoW Forever: Hyjal Summit Boss Loot Tables (2 Epic Items Dropped Per Kill!)
window.HYJAL_BOSS_LOOT = {
  bandalar: [
    { id: 'dreampiercer', name: '穿梦长枪', en: 'Dreampiercer', slot: '双手 · 长柄武器', ilvl: 75, rare75: true, icon: '🔱', stats: '196-304 伤害 · +28 敏捷 · +24 耐力', effect: '装备：致命一击提高2%，攻击强度提高48点。' },
    { id: 'starbreaker_gauntlets', name: '碎星者护手', en: 'Starbreaker Gauntlets', slot: '手部 · 锁甲', ilvl: 75, rare75: true, icon: '🧤', stats: '+24 敏捷 · +18 智力 · +16 耐力', effect: '装备：攻击强度提高44点，致命一击提高1%。' },
    { id: 'seed_of_eternity', name: '永恒之种', en: 'Seed of Eternity', slot: '饰品', ilvl: 65, icon: '🌱', stats: '唯一 · 饰品', effect: '装备：法术强度与治疗效果提高38点，施法有几率恢复240点法力。' },
    { id: 'eskhandar_left_claw', name: '艾斯卡达尔的左爪', en: "Eskhandar's Left Claw", slot: '主手 · 拳套', ilvl: 65, icon: '🐾', stats: '56-105 伤害 · 速度 1.50', effect: '击中时可能：攻击速度提高30%，持续5秒。(艾斯卡达尔之魂 1/4)' },
    { id: 'ironoak_breastplate', name: '铁橡胸甲', en: 'Ironoak Breastplate', slot: '胸部 · 板甲', ilvl: 65, icon: '🛡️', stats: '860 护甲 · +28 力量 · +26 耐力', effect: '装备：防御等级提高12点，格挡率提高2%。' },
    { id: 'vest_lightless_sky', name: '无光苍穹外衣', en: 'Vest of the Lightless Sky', slot: '胸部 · 皮甲', ilvl: 65, icon: '🥋', stats: '+28 敏捷 · +20 耐力', effect: '装备：攻击强度提高46点，躲闪提高1%。' }
  ],
  ancient_decay: [
    { id: 'seed_of_unreason', name: '迷惘之种', en: 'Seed of Unreason', slot: '饰品', ilvl: 75, rare75: true, icon: '🌰', stats: '唯一 · 史诗饰品', effect: '使用：法术强度提高145点，持续20秒(2分钟冷却)。' },
    { id: 'cord_ancient_burden', name: '远古重负束带', en: 'Cord of Ancient Burden', slot: '腰部 · 布甲', ilvl: 75, rare75: true, icon: '🎀', stats: '+21 智力 · +18 耐力', effect: '装备：法术强度提高42点，法术致命一击提高1%。' },
    { id: 'dynastic_breastplate', name: '王朝胸铠', en: 'Dynastic Breastplate', slot: '胸部 · 板甲', ilvl: 65, icon: '🛡️', stats: '890 护甲 · +30 力量 · +26 耐力', effect: '装备：命中提高1%，致命一击提高1%。' },
    { id: 'leggings_forgotten_duty', name: '遗忘职责护腿', en: 'Leggings of Forgotten Duty', slot: '腿部 · 锁甲', ilvl: 65, icon: '👖', stats: '+26 敏捷 · +22 耐力 · +14 智力', effect: '装备：攻击强度提高48点。' },
    { id: 'bulwark_lost_seasons', name: '失落季节壁垒', en: 'Bulwark of Lost Seasons', slot: '副手 · 盾牌', ilvl: 65, icon: '🔰', stats: '2840 护甲 · +24 耐力', effect: '装备：防御提高10点，格挡值提高36点。' }
  ],
  battalion: [
    { id: 'rumination', name: '沉思之戒', en: 'Rumination', slot: '手指 · 戒指', ilvl: 75, rare75: true, icon: '💍', stats: '+18 智力 · +15 耐力', effect: '装备：法术强度提高36点，法术暴击提高1%。' },
    { id: 'basaltus_seal', name: '巴萨图斯之印', en: "Basaltus' Seal", slot: '手指 · 戒指', ilvl: 75, rare75: true, icon: '🪨', stats: '+20 力量 · +22 耐力', effect: '装备：防御提高10点，招架提高1%。' },
    { id: 'moonscribe_trousers', name: '月铭长裤', en: 'Moonscribe Trousers', slot: '腿部 · 布甲', ilvl: 75, rare75: true, icon: '✨', stats: '+28 智力 · +22 耐力', effect: '装备：法术强度提高48点，法术命中提高1%。' },
    { id: 'footwraps_fallen_watch', name: '陨落哨兵裹足', en: 'Footwraps of the Fallen Watch', slot: '脚部 · 皮甲', ilvl: 65, icon: '👢', stats: '+22 敏捷 · +18 耐力', effect: '装备：致命一击提高1%，攻击强度提高34点。' },
    { id: 'legionstriders', name: '军团行者胫甲', en: 'Legionstriders', slot: '脚部 · 锁甲', ilvl: 65, icon: '🥾', stats: '+20 敏捷 · +18 耐力 · +12 智力', effect: '装备：攻击强度提高36点，自然法伤提高22点。' }
  ],
  gloomlurker: [
    { id: 'dreadmire_hatchet', name: '惧泽手斧', en: 'Dreadmire Hatchet', slot: '单手 · 斧', ilvl: 75, rare75: true, icon: '🪓', stats: '118-218 伤害 · 速度 2.60', effect: '装备：攻击强度提高38点，致命一击提高1%。' },
    { id: 'old_gloomlurker_eye', name: '老暮暗潜伏者之眼', en: 'Old Gloomlurker Eye', slot: '饰品', ilvl: 75, rare75: true, icon: '👁️', stats: '唯一 · 史诗饰品', effect: '装备：命中提高2%，法术与攻击强度提高42点。' },
    { id: 'cloak_miststalker', name: '迷雾潜行者披风', en: 'Cloak of the Miststalker', slot: '背部 · 披风', ilvl: 65, icon: '🧣', stats: '+19 敏捷 · +16 耐力', effect: '装备：攻击强度提高38点，命中提高1%。' },
    { id: 'fungal_crest_helm', name: '沼泽菌冠头盔', en: 'Fungal Crest Helm', slot: '头部 · 锁甲', ilvl: 65, icon: '🪖', stats: '+26 敏捷 · +22 耐力 · +16 智力', effect: '装备：自然法术强度提高32点，暴击提高1%。' },
    { id: 'deepmire_pauldrons', name: '深泽鳞甲护肩', en: 'Deepmire Pauldrons', slot: '肩部 · 板甲', ilvl: 65, icon: '🛡️', stats: '+22 力量 · +24 耐力', effect: '装备：躲闪提高1%，防御提高8点。' }
  ],
  gharalis: [
    { id: 'gharalis_nightmare', name: '加拉里斯的梦魇', en: "Gharalis' Nightmare", slot: '饰品', ilvl: 75, rare75: true, icon: '🐊', stats: '唯一 · 史诗饰品', effect: '使用：法术强度提高155点或攻击强度提高240点，持续20秒(2分钟冷却)。' },
    { id: 'halberd_of_regret', name: '悔恨长戟', en: 'Halberd of Regret', slot: '双手 · 长柄武器', ilvl: 75, rare75: true, icon: '🔱', stats: '202-318 伤害 · +32 力量 · +28 耐力', effect: '装备：致命一击提高2%，命中提高1%。' },
    { id: 'abysswalker_greathammer', name: '深渊行者巨锤', en: 'Abysswalker Greathammer', slot: '双手 · 锤', ilvl: 65, icon: '⚒️', stats: '+30 智力 · +26 耐力', effect: '装备：法术强度与治疗效果提高82点，法术暴击提高1%。' },
    { id: 'boilingtide_leggings', name: '沸潮巨鳄护腿', en: 'Boilingtide Scale Leggings', slot: '腿部 · 锁甲', ilvl: 65, icon: '👖', stats: '+25 敏捷 · +24 耐力', effect: '装备：致命一击提高2%，攻击强度提高36点。' },
    { id: 'wand_reeking_miasma', name: '剧毒瘴气魔杖', en: 'Wand of Reeking Miasma', slot: '远程 · 魔杖', ilvl: 65, icon: '🪄', stats: '96-178 暗影伤害', effect: '装备：暗影与火焰法术强度提高24点，法术命中提高1%。' }
  ],
  kathris: [
    { id: 't1_shoulder_harbinger', name: '【T1】堕落护肩·先驱者', en: 'Corrupted Pauldrons (Harbinger)', slot: 'T1 套装兑换物 · 战/萨/术', ilvl: 75, rare75: true, isToken: true, icon: '🟣', stats: '职业：战士 / 萨满祭司 / 术士', effect: '可在海加尔峰营地兑换 T1 史诗职业护肩！' },
    { id: 't1_shoulder_warden', name: '【T1】堕落护肩·守望者', en: 'Corrupted Pauldrons (Warden)', slot: 'T1 套装兑换物 · 猎/法/德', ilvl: 75, rare75: true, isToken: true, icon: '🟣', stats: '职业：猎人 / 法师 / 德鲁伊', effect: '可在海加尔峰营地兑换 T1 史诗职业护肩！' },
    { id: 't1_shoulder_sentinel', name: '【T1】堕落护肩·哨兵', en: 'Corrupted Pauldrons (Sentinel)', slot: 'T1 套装兑换物 · 骑/贼/牧', ilvl: 75, rare75: true, isToken: true, icon: '🟣', stats: '职业：圣骑士 / 潜行者 / 牧师', effect: '可在海加尔峰营地兑换 T1 史诗职业护肩！' },
    { id: 'shackles_lost_sisters', name: '迷失姐妹的镣铐', en: 'Shackles of Lost Sisters', slot: '手腕 · 布甲', ilvl: 75, rare75: true, icon: '⛓️', stats: '+18 智力 · +16 耐力', effect: '装备：法术强度提高34点，法术暴击提高1%。' },
    { id: 'soulrip_staff', name: '裂魂法杖', en: 'Soulrip Staff', slot: '双手 · 法杖', ilvl: 65, icon: '🔮', stats: '+32 智力 · +28 耐力', effect: '装备：法术强度提高88点，暗影与火焰暴击提高2%。' },
    { id: 'phantomspeaker_mask', name: '唤灵者面罩', en: 'Phantomspeaker Mask', slot: '头部 · 锁甲', ilvl: 65, icon: '🎭', stats: '+24 敏捷 · +20 智力 · +20 耐力', effect: '装备：攻击强度提高44点，致命一击提高1%。' }
  ],
  sylvestris: [
    { id: 'stormwraith_talon', name: '风暴怨灵之爪', en: "Stormwraith's Talon", slot: '主手 · 拳套', ilvl: 75, rare75: true, icon: '🦅', stats: '115-214 伤害 · 速度 2.50', effect: '装备：攻击强度提高42点，致命一击提高1%。' },
    { id: 'eskhandar_right_claw', name: '艾斯卡达尔的右爪', en: "Eskhandar's Right Claw", slot: '副手 · 拳套', ilvl: 75, rare75: true, icon: '🐾', stats: '54-102 伤害 · 速度 1.50', effect: '与左爪同时装备时触发艾斯卡达尔风暴狂怒！(艾斯卡达尔之魂 2/4)' },
    { id: 'featherstorm_longbow', name: '羽暴长弓', en: 'Featherstorm Longbow', slot: '远程 · 弓', ilvl: 65, icon: '🏹', stats: '104-188 伤害 · 速度 2.80', effect: '装备：远程攻击强度提高36点，命中与暴击各提高1%。' },
    { id: 'thundercrest_pauldrons', name: '雷冠肩铠', en: 'Thundercrest Pauldrons', slot: '肩部 · 锁甲', ilvl: 65, icon: '⚡', stats: '+24 敏捷 · +20 耐力 · +14 智力', effect: '装备：攻击强度提高46点，致命一击提高1%。' },
    { id: 'belt_restorative_gales', name: '愈风腰带', en: 'Belt of Restorative Gales', slot: '腰部 · 皮甲', ilvl: 65, icon: '🍃', stats: '+20 智力 · +16 耐力', effect: '装备：治疗与法术强度提高44点，每5秒恢复7点法力。' }
  ],
  anara: [
    { id: 'convergence_plate', name: '交汇星辰胸甲', en: 'Convergence Plate', slot: '胸部 · 板甲', ilvl: 75, rare75: true, icon: '⭐', stats: '+32 力量 · +28 耐力', effect: '装备：致命一击提高2%，命中提高1%。' },
    { id: 'eventide_blade', name: '暮潮之刃', en: 'Eventide Blade', slot: '主手 · 单手剑', ilvl: 75, rare75: true, icon: '🗡️', stats: '+18 智力 · +16 耐力', effect: '装备：法术强度提高78点，法术致命一击提高1%。' },
    { id: 'prism_of_duality', name: '光暗双生棱镜', en: 'Prism of Duality', slot: '饰品', ilvl: 65, icon: '💎', stats: '唯一 · 史诗饰品', effect: '装备：法术暴击提高2%，施法交替触发星光与暗影增伤。' },
    { id: 'robe_veiled_stars', name: '掩星长袍', en: 'Robe of Veiled Stars', slot: '胸部 · 布甲', ilvl: 65, icon: '🌌', stats: '+30 智力 · +24 耐力', effect: '装备：法术强度提高56点，法术命中提高1%。' },
    { id: 'signet_chillwind_well', name: '寒风月井指环', en: 'Signet of the Chillwind Well', slot: '手指 · 戒指', ilvl: 65, icon: '💍', stats: '+16 智力 · +14 耐力', effect: '装备：治疗效果提高48点，法术强度提高32点。' }
  ],
  minderel: [
    { id: 'cowl_winters_grace', name: '凛冬恩典兜帽', en: "Cowl of Winter's Grace", slot: '头部 · 布甲', ilvl: 75, rare75: true, icon: '❄️', stats: '+28 智力 · +22 耐力', effect: '装备：法术与治疗强度提高58点，每5秒恢复10点法力。' },
    { id: 'blackthorne_boots', name: '黑棘战靴', en: 'Blackthorne Boots', slot: '脚部 · 皮甲', ilvl: 75, rare75: true, icon: '🥾', stats: '+26 敏捷 · +20 耐力', effect: '装备：攻击强度提高44点，致命一击提高1%。' },
    { id: 'shroud_of_vitality', name: '生机斗篷', en: 'Shroud of Vitality', slot: '背部 · 披风', ilvl: 65, icon: '🌿', stats: '+18 智力 · +18 耐力', effect: '装备：法术与治疗强度提高42点，每5秒恢复8点法力。' },
    { id: 'foreststalker_treads', name: '林行者便鞋', en: 'Foreststalker Treads', slot: '脚部 · 锁甲', ilvl: 65, icon: '👢', stats: '+22 敏捷 · +18 耐力', effect: '装备：命中提高1%，攻击强度提高38点。' },
    { id: 'talisman_alaro', name: '阿拉罗的觉醒护符', en: "Talisman of Alaro's Awakening", slot: '饰品', ilvl: 65, icon: '🐻', stats: '唯一 · 防御饰品', effect: '使用：立刻回复1800点生命值并提高1200点护甲，持续15秒。' }
  ],
  stillwind: [
    { id: 't1_boots_harbinger', name: '【T1】堕落战靴·先驱者', en: 'Corrupted Boots (Harbinger)', slot: 'T1 套装兑换物 · 战/萨/术', ilvl: 75, rare75: true, isToken: true, icon: '🟣', stats: '职业：战士 / 萨满祭司 / 术士', effect: '可在海加尔峰营地兑换 T1 史诗职业战靴！' },
    { id: 't1_boots_warden', name: '【T1】堕落战靴·守望者', en: 'Corrupted Boots (Warden)', slot: 'T1 套装兑换物 · 猎/法/德', ilvl: 75, rare75: true, isToken: true, icon: '🟣', stats: '职业：猎人 / 法师 / 德鲁伊', effect: '可在海加尔峰营地兑换 T1 史诗职业战靴！' },
    { id: 't1_boots_sentinel', name: '【T1】堕落战靴·哨兵', en: 'Corrupted Boots (Sentinel)', slot: 'T1 套装兑换物 · 骑/贼/牧', ilvl: 75, rare75: true, isToken: true, icon: '🟣', stats: '职业：圣骑士 / 潜行者 / 牧师', effect: '可在海加尔峰营地兑换 T1 史诗职业战靴！' },
    { id: 'cloak_unerring', name: '无误精准披风', en: 'Cloak of the Unerring', slot: '背部 · 披风', ilvl: 75, rare75: true, icon: '🧣', stats: '+20 敏捷 · +16 耐力', effect: '装备：命中提高1%，攻击强度提高42点。' },
    { id: 'godhunter_grips', name: '弑神猎手护手', en: 'Godhunter Grips', slot: '手部 · 锁甲', ilvl: 75, rare75: true, icon: '🧤', stats: '+24 敏捷 · +18 耐力 · +12 智力', effect: '装备：致命一击提高2%，攻击强度提高40点。' },
    { id: 'stillwind_frostbow', name: '静风霜矢战弓', en: 'Stillwind Frostbow', slot: '远程 · 弓', ilvl: 65, icon: '🏹', stats: '106-194 伤害 · 速度 2.90', effect: '装备：命中提高1%，远程攻击强度提高42点。' }
  ],
  council: [
    { id: 'thorn_crown', name: '荆棘议会冠冕', en: 'Crown of the Thorn Council', slot: '头部 · 布甲', ilvl: 75, rare75: true, icon: '🌿', stats: '+30 智力 · +24 耐力', effect: '装备：法术强度提高52点，法术暴击提高2%。' },
    { id: 'gale_totem_band', name: '飓风德鲁伊指环', en: 'Ring of the Emerald Gale', slot: '手指 · 戒指', ilvl: 65, icon: '💍', stats: '+18 敏捷 · +16 耐力', effect: '装备：命中提高1%，攻击强度提高38点。' }
  ],
  nythus: [
    { id: 'dreambound_fang', name: '缚梦龙牙匕首', en: 'Fang of the Dreambound', slot: '主手 · 匕首', ilvl: 75, rare75: true, icon: '🐉', stats: '+20 智力 · +18 耐力', effect: '装备：法术强度提高84点，法术急速提高2%。' },
    { id: 'emerald_surge_cloak', name: '翡翠涌动披风', en: 'Cloak of Emerald Surge', slot: '背部 · 披风', ilvl: 65, icon: '🍃', stats: '+22 力量 · +18 耐力', effect: '装备：致命一击提高2%。' }
  ],
  wild_king: [
    { id: 'taldramir_legendary', name: '塔德拉米尔，低语之林', en: 'Taldramir, the Whispering Wood', slot: '传说 · 双手法杖', ilvl: 85, legendary: true, icon: '🌟', stats: '+42 智力 · +38 耐力 · +28 精神', effect: '装备：治疗与法术强度提高145点，施法召唤诺达希尔低语庇护全团！' },
    { id: 't1_chest_harbinger', name: '【T1】堕落胸甲·先驱者', en: 'Corrupted Chestguard (Harbinger)', slot: 'T1 套装兑换物 · 战/萨/术', ilvl: 75, rare75: true, isToken: true, icon: '🟣', stats: '职业：战士 / 萨满祭司 / 术士', effect: '可在海加尔峰营地兑换 T1 史诗职业胸甲！' }
  ]
};

/**
 * WoW Forever：巴罗深渊 / 地深兽穴（The Barrow Deeps）全 9 Boss 真实机制与流程脚本
 * 包含前 5 自由区首领 + 沃尔达纳尔监狱后 3 首领 + 第 9 号隐藏恶魔领主乌姆布里诺斯
 */
window.BARROW_DEEPS_BOSSES = [
  {
    id: 'bd_chillhowl',
    index: 1,
    raidId: 'barrow_deeps',
    tankCount: 2,
    name: 'Chillhowl',
    cnName: '寒嚎（晶光洞窟雪人）',
    wing: '外区#1 · 晶光洞窟',
    arenaTheme: 'snow_cliff',
    spriteType: 'minderel',
    defaultSubSprite: 'bear',
    portraitBg: ['#164e63', '#0b2236', '#060a12'],
    winHpPct: 0,
    hasInterrupt: false,
    hasDispel: false,
    hasTankSwap: true,
    summary: '10人深穴老一：坦克吃平砍叠加【严寒刺骨】易伤并在【寒霜猛击】死刑前换坦；全团分散躲【石笋翻涌】冰刺与远程【滚雪巨石】；【刺骨寒风】强力拉人向 Boss 聚拢，必须全程往外猛跑，躲开紧随其后的【狂怒重击】落地大红圈与永久【雪堆】冰面！',
    flowSteps: ['冰刺分散 + 躲滚雪巨石', '寒霜猛击死刑换坦', '刺骨寒风拉人外跑 + 躲狂怒重击雪堆', '终轮拉人+冰刺死刑收尾'],
    tips: [
      '【刺骨寒风 → 狂怒重击】：Boss 引导强风把全团往脚下吸！全程按反方向往外猛跑，拉人结束瞬间 Boss 会砸出大范围【狂怒重击】并留下减速冰面【雪堆】！',
      '【石笋翻涌 + 滚雪巨石】：冰刺点名 5 码小范围冰伤保持松散站位；看到滚来的白色【滚雪巨石】立刻横向侧移躲避！',
      '【严寒刺骨 + 寒霜猛击】：主坦叠高层易伤后，拉人结束必接【寒霜猛击】坦克死刑，副坦读条前秒嘲承伤！'
    ],
    duration: 46,
    script: [
      { t: 3.0, phase: 0, label: 'P1 冰刺分散 + 滚雪巨石', type: 'ground_circles', count: 5, delay: 1.8, radius: 48, name: '石笋翻涌(冰刺分散!)', color: '#38bdf8', warn: '❄️【石笋翻涌】脚下冒出冰刺！立刻走出蓝色冰圈！' },
      { t: 7.5, phase: 0, type: 'bd_snowball', count: 2, name: '滚雪巨石(横向闪避!)', warn: '⛄ 寒嚎掷出高伤【滚雪巨石】！立刻横向侧移躲开雪球路线！' },
      { t: 12.5, phase: 1, label: '严寒刺骨高层 · 寒霜猛击换坦', type: 'tank_swap_prompt', dur: 3.8, name: '寒霜猛击(死刑换坦!)', icon: '❄️', advice: '严寒刺骨高层！双坦死刑前立刻换嘲！' },
      { t: 17.5, phase: 2, label: '刺骨寒风强拉 → 狂怒重击雪堆!', type: 'bd_frigid_squall', pullDur: 3.6, slamRadius: 155, name: '刺骨寒风(逆风外跑!)', warn: '🌪️【刺骨寒风】强力向 Boss 吸人！立刻全程往外跑，躲开紧随的【狂怒重击】大红圈！' },
      { t: 25.0, phase: 2, type: 'ground_circles', count: 5, delay: 1.7, radius: 48, name: '石笋翻涌(拉人后双冰刺!)', color: '#38bdf8' },
      { t: 29.0, phase: 2, type: 'tank_swap_prompt', dur: 3.6, name: '寒霜猛击(拉人后死刑!)', icon: '❄️', advice: '拉人结束必接寒霜猛击死刑，副坦秒嘲！' },
      { t: 34.5, phase: 3, label: '终轮 · 刺骨寒风+滚雪巨石收尾', type: 'bd_frigid_squall', pullDur: 3.6, slamRadius: 155, name: '终极刺骨寒风(外跑躲砸!)', warn: '🌪️ 第二波【刺骨寒风】！全程外跑远离雪堆与重击圈！' },
      { t: 41.0, phase: 3, type: 'bd_snowball', count: 3, name: '滚雪巨石连发' }
    ]
  },
  {
    id: 'bd_tangleclaw',
    index: 2,
    raidId: 'barrow_deeps',
    tankCount: 2,
    name: 'Elder Tangleclaw',
    cnName: '长者纠爪（熊怪萨满）',
    wing: '外区#2 · 黑木洞',
    arenaTheme: 'decay_woods',
    spriteType: 'minderel',
    portraitBg: ['#14532d', '#0b2919', '#060a12'],
    winHpPct: 0,
    hasInterrupt: false,
    hasDispel: false,
    hasTankSwap: false,
    summary: '黑木熊怪萨满战：全团保持 ≥5 码分散防【闪电链】连跳；周期性随机组合召唤四系图腾，严格按【🔥火图腾(第1) → 💧水图腾救水泡(第2) → 🌪️风图腾攻速(第3) → 🪨土图腾召小怪(第4)】优先级左键集火转火；30% 血一次性召唤【四系全齐图腾】爆发通关！',
    flowSteps: ['分散防闪电链 + 火/水图腾组合', '风/土图腾组合(拆土图腾清小怪)', '二轮闪电链 + 火/风图腾', '30% 四系全齐图腾终极爆发!'],
    tips: [
      '【图腾击杀铁律：火 → 水 → 风 → 土】：🔥火焰图腾每 2 秒全团递增火伤必须第一秒转火；💧流水图腾把队友困在水泡里第二顺位打爆救人；🌪️狂风图腾叠 Boss 攻速第三；🪨大地图腾打掉瞬间召唤出的土元素会立刻消失！',
      '【闪电链 5 码分散】：Boss 读条【闪电链】最多弹跳 5 人，保持与队友松散站位防止连电暴毙！',
      '【30% 血四图腾齐出】：压进 30% 时四根图腾同时落地，优先左键点杀🔥火焰图腾与💧流水图腾稳住团血！'
    ],
    duration: 48,
    script: [
      { t: 3.0, phase: 0, label: 'P1 第一组图腾：🔥火 + 💧水', type: 'bd_totem_combo', totems: ['fire', 'water'], name: '火+水图腾(先杀火再救水!)', warn: '🔥💧 长者纠爪插下【火焰图腾 + 流水图腾】！第一优先左键点杀火焰图腾，再打破水泡救队友！' },
      { t: 11.5, phase: 0, type: 'spread_bomb', targets: ['player', 'ranged1', 'melee2'], dur: 4.0, radius: 66, name: '闪电链(5码分散防连跳!)', icon: '⚡', advice: '立刻与队友拉开 5 码防止闪电链连跳！' },
      { t: 17.5, phase: 1, label: 'P2 第二组图腾：🌪️风 + 🪨土', type: 'bd_totem_combo', totems: ['wind', 'earth'], name: '风+土图腾(拆土图腾清怪!)', warn: '🌪️🪨 召唤【狂风图腾 + 大地图腾】！先拆狂风减坦压，打爆大地图腾即可让土元素直接消失！' },
      { t: 26.5, phase: 2, label: '第三组图腾：🔥火 + 🌪️风 + 闪电链', type: 'bd_totem_combo', totems: ['fire', 'wind'], name: '火+风图腾(秒拆火!)' },
      { t: 31.0, phase: 2, type: 'spread_bomb', targets: ['player', 'melee1', 'ranged2'], dur: 4.0, radius: 66, name: '闪电链(分散!)', icon: '⚡', advice: '保持 5 码分散！' },
      { t: 36.0, phase: 3, label: '🔥💧🌪️🪨 30% 四系图腾全齐!', type: 'bd_totem_combo', totems: ['fire', 'water', 'wind', 'earth'], name: '30% 四图腾齐出(先火后水!)', warn: '⚠️ 30% 血大招！四系图腾同时降临，第一时间左键秒杀【火焰图腾】→【流水图腾】！' }
    ]
  },
  {
    id: 'bd_khalith',
    index: 3,
    raidId: 'barrow_deeps',
    tankCount: 2,
    name: 'Khalith & Arrax',
    cnName: '恐网者卡利斯 & 育母阿拉克斯',
    wing: '外区#3 · 蜘蛛巢穴',
    arenaTheme: 'decay_woods',
    spriteType: 'gharalis',
    partnerModelKey: 'gloomlurker',
    partnerName: '恐网者卡利斯(盯人小蛛)',
    hasDualBoss: true,
    portraitBg: ['#1a2e05', '#142609', '#060a12'],
    winHpPct: 0,
    hasInterrupt: false,
    hasDispel: true,
    hasTankSwap: false,
    summary: '蜘蛛双子同步击杀战（共享/同步血线）：大蜘蛛【育母阿拉克斯】对坦重击【穿透打击】并周期释放全团剧毒【毁灭枯萎】(按[E]秒驱毒)；小蜘蛛【恐网者卡利斯】会红线锁定随机玩家【盯人追击】，被盯者立刻绕着大蜘蛛外圈风筝方便顺劈，且严禁踩中场边白色减速蛛网！',
    flowSteps: ['双蛛同压 + 驱散毁灭枯萎', '卡利斯红线盯人风筝(避蛛网!)', '二轮毒雨 + 穿透打击', '终轮盯人风筝双蛛同步击杀'],
    tips: [
      '【双目标同步击杀】：育母阿拉克斯与恐网者卡利斯必须同时击倒（双目标同步压血）！',
      '【红线盯人风筝 + 避开减速蛛网】：被卡利斯红线锁定时绝不能被追上，绕大蜘蛛外圈风筝让近战顺劈，同时远离地上的白色【减速蛛网】防被黏住暴毙！',
      '【全团毒箭雨秒驱】：大蜘蛛释放【毁灭枯萎】全团剧毒，第一时间按 [E] 驱散（实战萨满插清毒图腾）！'
    ],
    duration: 46,
    script: [
      { t: 3.0, phase: 0, label: 'P1 蛛网陷阱 + 毁灭枯萎剧毒', type: 'dispel_debuff', targets: ['player', 'melee1', 'ranged1', 'heal2'], dur: 7.5, name: '毁灭枯萎(剧毒秒驱!)', icon: '☠️', advice: '蜘蛛毒雨！立刻按 [E] 秒解剧毒！', safeAnywhere: true },
      { t: 9.0, phase: 1, label: '恐网者卡利斯 · 红线盯人风筝!', type: 'bd_spider_fixate', dur: 6.5, webCount: 3, name: '卡利斯盯人(绕大蛛风筝·躲蛛网!)', warn: '🕷️【恐网者卡利斯】红线锁定你！绕大蜘蛛外圈风筝别被追上，绝不踩白色减速蛛网！' },
      { t: 18.0, phase: 2, label: '育母阿拉克斯 · 穿透打击 + 毒雨', type: 'frontal_cone', cast: 1.5, radius: 145, angle: 0.95, name: '穿透打击(避开头前!)', color: '#84cc16', warn: '大蜘蛛正面释放【穿透打击】！避开正面锥形！' },
      { t: 22.5, phase: 2, type: 'dispel_debuff', targets: ['player', 'melee2', 'ranged2', 'heal1'], dur: 7.0, name: '毁灭枯萎(二轮剧毒!)', icon: '☠️', advice: '立刻按 [E] 驱散剧毒！', safeAnywhere: true },
      { t: 29.0, phase: 3, label: '终轮 · 红线盯人 + 同步斩杀双蛛', type: 'bd_spider_fixate', dur: 6.5, webCount: 4, name: '卡利斯终极盯人(风筝顺劈!)', warn: '🕷️ 卡利斯再次红线盯人！绕大蜘蛛顺劈风筝，双蛛同步击杀！' },
      { t: 38.5, phase: 3, type: 'dispel_debuff', targets: ['player', 'melee1', 'ranged3'], dur: 6.5, name: '毁灭枯萎(收尾驱毒)', icon: '☠️', advice: '按 [E] 解毒收尾！', safeAnywhere: true }
    ]
  },
  {
    id: 'bd_well_of_sorrow',
    index: 4,
    raidId: 'barrow_deeps',
    tankCount: 2,
    name: 'Well of Sorrow',
    cnName: '悲伤之井（极速木桩战）',
    wing: '外区#4 · 菌林水泽',
    arenaTheme: 'mist_lake',
    spriteType: 'gloomlurker',
    portraitBg: ['#1e1b4b', '#0f172a', '#060a12'],
    winHpPct: 0,
    hasInterrupt: false,
    hasDispel: false,
    hasTankSwap: false,
    summary: '4分钟极限 DPS 压榨木桩战：周期性赋予你【压倒之力】——极速暴涨、输出起飞，但每 1.5 秒叠 1 层递增冰伤（叠满 8 层会瞬间暴毙！）；场上刷新【腐化之泪】小软，击杀后原地留下【净化绿水池】，叠到 4–6 层时主动踩绿水消层清场（别低层乱踩浪费绿水！）！',
    flowSteps: ['获得压倒之力(极速暴涨+叠层)', '击杀腐化之泪留绿水 · 高层踩水消层!', '二轮压倒之力极限爆发', '终轮消层 · 4分钟狂暴前RUSH!'],
    tips: [
      '【压倒之力：高风险高回报】：中【压倒之力】后你的攻速与施法大幅加快，但层数会不断飙升造成巨额冰伤，满 8 层必扣心！',
      '【杀小软留绿水 · 高层精准消层】：优先转火打掉【腐化之泪】小软，它死后原地留下绿色【净化水池】；等你叠到 4–6 层再踩进绿水瞬间清零层数（绿水踩一次即消失，切勿 1-2 层就踩光！）！',
      '【近战有人 + 极限输出】：保持坦克贴近 Boss 防止发飙，利用极速窗口在狂暴前疯狂压榨 DPS！'
    ],
    duration: 46,
    script: [
      { t: 2.5, phase: 0, label: 'P1 压倒之力启动 · 极速飙升!', type: 'bd_power_overwhelming', dur: 16.0, maxStacks: 8, name: '压倒之力(高急速·叠层痛!)', warn: '⚡ 你获得了【压倒之力】！攻速暴涨但层数不断升高，快打掉小软留绿水，叠到 4–6 层去踩绿水消层！' },
      { t: 4.5, phase: 0, type: 'spawn_adds', addType: 'sorrow_tear', addName: '腐化之泪(杀后留消层绿水!)', count: 2, hp: 2.2, dropCleansePool: true, color: '#2ee59d', warn: '💧 刷出 2 只【腐化之泪】！击杀后会在原地留下【净化绿水】，叠高层后踩水消层！' },
      { t: 15.0, phase: 1, label: '悲伤浪涌 + 二波腐化之泪', type: 'boss_aoe_ring', radius: 145, cast: 2.0, name: '悲伤浪涌(躲中场波纹!)', color: '#38bdf8' },
      { t: 19.5, phase: 2, label: 'P2 二轮压倒之力 + 3只小软', type: 'bd_power_overwhelming', dur: 16.0, maxStacks: 8, name: '压倒之力(二轮极速!)', warn: '⚡ 二轮【压倒之力】！先杀小软分散留绿水，叠到高层及时踩水清层！' },
      { t: 21.0, phase: 2, type: 'spawn_adds', addType: 'sorrow_tear', addName: '腐化之泪(留消层绿水)', count: 3, hp: 2.2, dropCleansePool: true, color: '#2ee59d' },
      { t: 35.5, phase: 3, label: '终轮 · 狂暴倒计时全爆发 RUSH!', type: 'bd_power_overwhelming', dur: 11.0, maxStacks: 8, name: '压倒之力(终极爆发!)' },
      { t: 36.5, phase: 3, type: 'spawn_adds', addType: 'sorrow_tear', addName: '腐化之泪', count: 2, hp: 2.0, dropCleansePool: true, color: '#2ee59d' }
    ]
  },
  {
    id: 'bd_amethrax',
    index: 5,
    raidId: 'barrow_deeps',
    tankCount: 2,
    name: 'Amethrax',
    cnName: '阿梅斯拉克斯（紫晶石巨人）',
    wing: '外区#5 · 紫晶大厅',
    arenaTheme: 'ruin_camp',
    spriteType: 'battalion',
    defaultSubSprite: 1,
    portraitBg: ['#3b0764', '#1e0b36', '#060a12'],
    winHpPct: 0,
    hasInterrupt: false,
    hasDispel: false,
    hasTankSwap: true,
    summary: '晶光大厅守关石巨人（空间压缩战）：周期释放全屏奥术【晶洞脉冲】；【紫晶排斥】在 Boss 当前位置留下永久高伤【大紫水晶】，主坦顺时针沿外墙拉走节省干净场地；【水晶破坏者】正面重击击飞并叠加 +50% 易伤【锯齿伤口】，双坦背靠外墙读条换嘲！',
    flowSteps: ['晶洞脉冲 + 首次紫晶排斥(顺时针拉走)', '水晶破坏者背墙换坦', '二轮紫晶压缩场地 + 脉冲', '终轮水晶破坏者 · 场地填满前击杀'],
    tips: [
      '【永久大紫水晶 · 场地顺时针轮转】：每次【紫晶排斥】都会在 Boss 脚下生成一块永久紫水晶（靠近持续受高伤），坦克会顺时针沿外墙拉走，大团跟紧远离旧水晶！',
      '【水晶破坏者 · 绝不站正面】：正面超大扇形高伤+击飞，叠加 +50% 易伤【锯齿伤口】，主/副坦靠墙换嘲！',
      '【晶洞脉冲】：全团奥术脉冲 AoE，避开地上散落的小水晶爆裂圈并配合治疗稳血！'
    ],
    duration: 48,
    script: [
      { t: 3.0, phase: 0, label: 'P1 晶洞脉冲(躲散落晶爆)', type: 'ground_circles', count: 5, delay: 1.9, radius: 52, name: '晶洞脉冲(躲紫晶爆裂!)', color: '#c084fc', warn: '💎【晶洞脉冲】全屏奥术震荡！避开地上紫色晶爆圈！' },
      { t: 8.0, phase: 0, type: 'bd_amethyst_expulsion', stepIdx: 1, radius: 66, name: '紫晶排斥(留永久大紫晶!)', warn: '💜 阿梅斯拉克斯留下永久【大紫水晶】！远离紫晶范围，跟随坦克顺时针移往下一外墙点！' },
      { t: 13.5, phase: 1, label: '水晶破坏者(正面击飞·双坦换嘲!)', type: 'frontal_cone', cast: 1.7, radius: 165, angle: 1.0, name: '水晶破坏者(+50%易伤换坦!)', color: '#ff3b5c', swapHint: true, warn: '🪨【水晶破坏者】正面重击击飞！双坦背靠外墙换嘲，DPS 绝不站正面！' },
      { t: 20.0, phase: 2, label: '二轮 · 紫晶排斥 + 晶洞脉冲', type: 'bd_amethyst_expulsion', stepIdx: 2, radius: 66, name: '紫晶排斥#2(顺时针推进!)' },
      { t: 25.0, phase: 2, type: 'ground_circles', count: 6, delay: 1.8, radius: 52, name: '晶洞脉冲(二轮!)', color: '#c084fc' },
      { t: 30.5, phase: 2, type: 'frontal_cone', cast: 1.6, radius: 165, angle: 1.0, name: '水晶破坏者(二轮换坦!)', color: '#ff3b5c', swapHint: true },
      { t: 36.5, phase: 3, label: '终轮 · 三号大紫晶 + 软狂暴前击杀', type: 'bd_amethyst_expulsion', stepIdx: 3, radius: 66, name: '紫晶排斥#3(空间告急!)', warn: '⚠️ 第 3 块永久大紫水晶落地！外围干净空地告急，全力压死阿梅斯拉克斯！' },
      { t: 41.5, phase: 3, type: 'frontal_cone', cast: 1.6, radius: 165, angle: 1.0, name: '终极水晶破坏者', color: '#ff3b5c', swapHint: true }
    ]
  },
  {
    id: 'bd_dellynar',
    index: 6,
    raidId: 'barrow_deeps',
    tankCount: 2,
    name: "Del'lynar Songwood",
    cnName: '德林纳尔·松木（监狱1号）',
    wing: '内区#6 · 沃尔达纳尔监狱',
    arenaTheme: 'snow_eclipse',
    spriteType: 'anara',
    portraitBg: ['#172554', '#1e1b4b', '#060a12'],
    winHpPct: 10, // 真实机制：压至 10% 血通关！
    hasInterrupt: false,
    hasDispel: false,
    hasTankSwap: false,
    summary: '沃尔达纳尔监狱 1 号（打到 10% 血通关！）：核心机制【奥术宝珠】需 3–4 人站进蓝圈共同分摊，吃球后获得 14 秒【奥术脆弱 (+500% 奥术易伤)】——下一波宝珠【严禁连吃】必须让给另一组队友分摊！同时躲开瞬移留下的【法力池】与【符文风暴】，压至 10% 血通关！',
    flowSteps: ['第1波奥术宝珠(无易伤进圈分摊!)', '法力池 + 符文风暴走位', '第2波奥术宝珠(有易伤切勿连吃!)', '时间停止抬血 · 压至10%通关!'],
    tips: [
      '【奥术宝珠 A/B 组轮换分摊】：身上【没有】奥术脆弱时，第一时间站进紫色/蓝色【奥术宝珠分摊圈】帮队友吃球；吃球后身上会挂 14 秒【+500% 奥术易伤】，下波宝珠务必远离圈外交给另一组队友，连吃即秒！',
      '【法力池 + 符文风暴】：德林纳尔瞬移会在原地留下伤害【法力池】，立刻走开；【符文风暴】阶段连续躲圈稳血！',
      '【10% 血通关】：与真实深穴一致，血量压至 10% 时战斗直接结束通关！'
    ],
    duration: 48,
    script: [
      { t: 3.5, phase: 0, label: 'P1 第1波奥术宝珠 (无易伤快进圈分摊!)', type: 'bd_arcane_orb_soak', waveNum: 1, cast: 3.4, radius: 68, vulnDur: 14.0, name: '奥术宝珠#1(进圈分摊!)', warn: '🔮 第 1 波【奥术宝珠】来袭！你目前无易伤，立刻站进蓝色分摊圈与队友分担伤害！' },
      { t: 10.5, phase: 1, label: '奥术瞬移留法力池 + 符文风暴', type: 'ground_circles', count: 5, delay: 1.9, radius: 52, name: '法力池与符文风暴(快躲开!)', color: '#38bdf8', warn: '✨ 德林纳尔瞬移并释放【符文风暴】！避开地上蓝色法力池！' },
      { t: 15.0, phase: 2, label: '第2波奥术宝珠 (带易伤严禁连吃!)', type: 'bd_arcane_orb_soak', waveNum: 2, cast: 3.4, radius: 68, vulnDur: 14.0, name: '奥术宝珠#2(带易伤远离!)', warn: '⚠️ 第 2 波【奥术宝珠】！如果你刚分摊完仍带【+500% 奥术脆弱】，绝不要进圈，交给 B 组队友分摊！' },
      { t: 23.0, phase: 2, type: 'boss_aoe_ring', radius: 140, cast: 2.2, name: '符文风暴(中场爆发!)', color: '#818cf8' },
      { t: 29.0, phase: 3, label: '第3波奥术宝珠 (易伤已消可分摊!)', type: 'bd_arcane_orb_soak', waveNum: 3, cast: 3.4, radius: 68, vulnDur: 14.0, name: '奥术宝珠#3(轮换分摊!)', warn: '🔮 第 3 波【奥术宝珠】！检查身上易伤是否已消，无易伤进圈分摊！' },
      { t: 36.5, phase: 3, label: '时间停止 + 压至 10% 血通关!', type: 'ground_circles', count: 6, delay: 1.8, radius: 50, name: '时间停止·奥术冲击', color: '#a855f7', warn: '⏳【时间停止】！稳住血线躲开奥术余波，将德林纳尔压至 10% 血通关！' }
    ]
  },
  {
    id: 'bd_ravus_darlissa',
    index: 7,
    raidId: 'barrow_deeps',
    tankCount: 2,
    name: 'Ravus & Darlissa',
    cnName: '雷沃斯与达莉莎（监狱双子）',
    wing: '内区#7 · 沃尔达纳尔监狱',
    arenaTheme: 'crypt',
    spriteType: 'battalion',
    defaultSubSprite: 0,
    partnerModelKey: 'kathris',
    partnerName: '达莉莎(共享血池·拉离)',
    hasDualBoss: true,
    dualSeparate: true,
    portraitBg: ['#4c0519', '#2b091b', '#060a12'],
    winHpPct: 0,
    hasInterrupt: false,
    hasDispel: true,
    hasTankSwap: false,
    summary: '监狱双子共享血池战：双坦将雷沃斯与达莉莎远距离拉开防光环强化，大团集中压一侧；【原始吸引】魅惑远程队友缓步走向 Boss，必须第一时间集火/控制打至 50% 血破除魅惑，绝不能让他们贴近 Boss！中【轰然退场】跑到场边按 [E] 驱散放暗影池，躲开【激情新星】！',
    flowSteps: ['双子拉离 + 轰然退场排边暗影池', '原始吸引(速控/集火破除队友魅惑!)', '激情新星躲圈 + 二轮排池', '终轮双魅惑速救斩杀双子'],
    tips: [
      '【原始吸引 · 绝不让被魅惑队友碰到 Boss】：Boss 会魅惑队友并使其走向双子！立刻集火打爆被魅惑队友的魅惑护盾（模拟打至 50% 血解控），若走到 Boss 脚下会瞬间炸团扣心！',
      '【轰然退场排边】：中点名立刻跑去场地边缘按 [E] 驱散，把暗影池排在外围别堵中场！',
      '【双子共享血池】：双坦将两人拉在左右两侧，大团抱紧一侧稳定输出即可同时压低共享血量！'
    ],
    duration: 48,
    script: [
      { t: 3.0, phase: 0, label: 'P1 轰然退场(跑去场边排暗影池!)', type: 'edge_dispel', targets: ['player', 'ranged2'], dur: 7.5, radius: 46, name: '轰然退场(场边驱散!)', icon: '🟣', advice: '先跑到外围场边再按 [E] 驱散留暗影池！', patchName: '暗影池', patchColor: '#7e22ce' },
      { t: 10.5, phase: 1, label: '原始吸引 · 队友被魅惑(速打破除!)', type: 'bd_primal_attraction', count: 1, hp: 3.0, name: '被魅惑的队友(速打破控!)', warn: '💘 达莉莎施放【原始吸引】魅惑了队友！绝不能让他走到 Boss 脚下，立刻集火打破魅惑！' },
      { t: 19.0, phase: 2, label: '激情新星(躲避范围爆发)', type: 'boss_aoe_ring', radius: 150, cast: 2.0, name: '激情新星(撤出红圈!)', color: '#f43f5e', warn: '💥【激情新星】读条！立刻撤出范围红圈！' },
      { t: 24.0, phase: 2, type: 'edge_dispel', targets: ['player', 'melee2', 'ranged1'], dur: 7.5, radius: 46, name: '轰然退场(二轮排边!)', icon: '🟣', advice: '跑去外围场边按 [E] 驱散！', patchName: '暗影池', patchColor: '#7e22ce' },
      { t: 32.0, phase: 3, label: '终轮 · 双人原始吸引 + 激情新星', type: 'bd_primal_attraction', count: 2, hp: 2.6, name: '被魅惑的队友(双救!)', warn: '💘 双目标【原始吸引】！全员爆发立刻打断两名被魅惑队友的行进！' },
      { t: 40.5, phase: 3, type: 'boss_aoe_ring', radius: 150, cast: 1.9, name: '终极激情新星', color: '#f43f5e' }
    ]
  },
  {
    id: 'bd_sonya',
    index: 8,
    raidId: 'barrow_deeps',
    tankCount: 2,
    name: 'Sonya Darkhallow',
    cnName: '索尼娅·暗影之谷（监狱尾王）',
    wing: '内区#8 · 监狱尾王(掉倒转秒表)',
    arenaTheme: 'crypt',
    spriteType: 'kathris',
    portraitBg: ['#1e1b4b', '#17102e', '#060a12'],
    winHpPct: 0,
    hasInterrupt: false,
    hasDispel: true,
    hasTankSwap: true,
    summary: '沃尔达纳尔监狱尾王（掉落【倒转秒表】！）：应对光暗场地【吞噬暗影】分散与暗影池，躲开索尼娅【闪现 + 刀扇】近身范围流血；压至 22% 血时索尼娅开启【99% 减伤无敌】并召唤【复仇化身】，全团必须立刻转火秒杀复仇化身才能破盾斩杀索尼娅！（击杀后复活她可开启隐藏 9 号 Boss！）',
    flowSteps: ['吞噬暗影分散 + 破甲换坦', '闪现刀扇(秒出近身红圈!)', '22% P2 复仇化身(索尼娅99%无敌·秒转火!)', '破盾斩杀索尼娅(解锁隐藏Boss!)'],
    tips: [
      '【闪现 + 刀扇】：索尼娅会突然闪现到你附近并读条【刀扇】，立刻横向撤出刀扇红圈防吃高额物理流血！',
      '【吞噬暗影】：中暗影印记跑向空地按 [E] 驱散或分散，保持场中干净！',
      '【22% 血 P2 复仇化身】：索尼娅 99% 减伤免疫伤害！全团立刻转火秒杀【复仇化身】，化身倒地后索尼娅无敌解除，全力斩杀！'
    ],
    duration: 50,
    script: [
      { t: 3.0, phase: 0, label: 'P1 吞噬暗影 + 暗影破甲换坦', type: 'spread_bomb', targets: ['player', 'melee2', 'ranged1'], dur: 4.5, radius: 68, name: '吞噬暗影(分散站位!)', icon: '🌑', advice: '光影交替！立刻与队友分散防暗影溅射！' },
      { t: 8.5, phase: 0, type: 'tank_swap_prompt', dur: 3.8, name: '暗影破甲(双坦换嘲!)', icon: '⚔️', advice: '重破甲打击！双坦及时换嘲！' },
      { t: 13.0, phase: 1, label: '闪现 + 刀扇(立刻撤出红圈!)', type: 'bd_sonya_blink_fan', cast: 1.8, radius: 130, name: '闪现·刀扇(快躲出圈!)', warn: '🗡️ 索尼娅【闪现】突袭人群并释放【刀扇】！立刻跑出红色刀扇范围！' },
      { t: 19.0, phase: 1, type: 'edge_dispel', targets: ['player', 'ranged2'], dur: 7.5, radius: 46, name: '暗影裂池(场边驱散!)', icon: '🌑', advice: '跑去外围按 [E] 驱散放暗影池！', patchName: '暗影裂池', patchColor: '#581c87' },
      { t: 25.0, phase: 1, type: 'bd_sonya_blink_fan', cast: 1.7, radius: 130, name: '闪现·刀扇(二连!)' },
      { t: 30.5, phase: 2, label: '👻 22% P2 复仇化身(索尼娅99%无敌!)', type: 'bd_sonya_avatar', hp: 9.5, name: '复仇化身(秒转火破无敌!)', warn: '👻 22% 进 P2！索尼娅开启【99% 减伤无敌】并召唤【复仇化身】！全团第一时间集火秒杀复仇化身！' },
      { t: 42.0, phase: 3, label: '终局 · 无敌解除斩杀索尼娅!', type: 'bd_sonya_blink_fan', cast: 1.7, radius: 130, name: '终极刀扇(躲圈收尾!)', warn: '⚔️ 复仇化身已破，无敌解除！躲开最后一次刀扇全力斩杀索尼娅！' }
    ]
  },
  {
    id: 'bd_umbrinoth',
    index: 9,
    raidId: 'barrow_deeps',
    tankCount: 2,
    name: 'Umbrinoth',
    cnName: '乌姆布里诺斯（隐藏9号恶魔领主）',
    wing: '隐藏#9 · 复活索尼娅解锁',
    arenaTheme: 'crypt',
    spriteType: 'battalion',
    defaultSubSprite: 0,
    portraitBg: ['#450a0a', '#26070c', '#060a12'],
    winHpPct: 0,
    hasInterrupt: true,
    hasDispel: true,
    hasTankSwap: true,
    summary: '巴罗深渊终极隐藏 Boss（击杀索尼娅后对其尸体施放复活解锁 · 未削弱硬核挑战 · 绝世战刃奎尔沙拉任务线！）：避开正面【地狱火斩击】叠伤顺劈；中【末日/混沌印记】立刻跑出大团按 [E] 驱散；躲开【混沌之雨】天降地狱火并按 [Q] 秒断邪能小鬼读条、迅速清理虚空裂隙恶魔！',
    flowSteps: ['地狱火斩击避头前 + 末日印记出人群驱散', '混沌之雨天降地狱火 + [Q]打断小鬼', '军团混沌印记 + 二轮地狱火斩击', '虚空裂隙总攻 · 斩杀深渊恶魔领主!'],
    tips: [
      '【隐藏解锁方式】：真实团本中击杀 8 号索尼娅后不要退本，对其尸体施放复活技能对话即可开启隐藏密室挑战乌姆布里诺斯！',
      '【地狱火斩击 + 军团印记】：正面锥形火焰重劈【地狱火斩击】绝不可误入头前；中【末日/混沌印记】必须第一时间跑离人群再按 [E] 驱散防炸团！',
      '【混沌之雨 + 虚空裂隙恶魔】：天降绿火躲落点，落地刷出地狱火与读条【邪能箭】的小鬼，立刻按 [Q] 秒断并优先集火清怪！'
    ],
    duration: 54,
    script: [
      { t: 3.0, phase: 0, label: 'P1 地狱火斩击(避开头前!)', type: 'frontal_cone', cast: 1.7, radius: 170, angle: 1.05, name: '地狱火斩击(火焰易伤!)', color: '#ef4444', swapHint: true, warn: '🔥 恶魔领主正面挥出【地狱火斩击】！切勿站头前，坦克分担换嘲！' },
      { t: 8.5, phase: 0, type: 'edge_dispel', targets: ['player', 'ranged1', 'melee2'], dur: 7.5, radius: 52, name: '末日印记(跑出人群驱散!)', icon: '💀', advice: '军团末日印记！先跑离人群到空地再按 [E] 驱散！', patchName: '邪能末日火', patchColor: '#dc2626' },
      { t: 15.5, phase: 1, label: '☄️ 混沌之雨(躲天降地狱火 + 断小鬼!)', type: 'bd_infernal_rain', count: 4, addCount: 2, cast: 2.0, name: '混沌之雨·地狱火降临!', warn: '☄️【混沌之雨】天降邪能陨石！躲开绿色落点并按 [Q] 秒断刷出的邪能小鬼！' },
      { t: 24.5, phase: 2, label: '虚空裂隙 · 邪能施法打断 + 混沌印记', type: 'interrupt_cast', cast: 2.5, name: '军团邪能爆裂(必按Q秒断!)', warn: '⚡ 乌姆布里诺斯引导【军团邪能爆裂】！立刻按 [Q] 秒断防团灭！' },
      { t: 29.0, phase: 2, type: 'spread_bomb', targets: ['player', 'melee1', 'ranged2', 'heal2'], dur: 4.5, radius: 74, name: '混沌印记(10码大分散!)', icon: '🔥', advice: '军团混沌印记！立刻散开 10 码防连炸！' },
      { t: 35.0, phase: 2, type: 'frontal_cone', cast: 1.6, radius: 170, angle: 1.05, name: '地狱火斩击(二轮!)', color: '#ef4444', swapHint: true },
      { t: 40.5, phase: 3, label: '🔥 终局 · 虚空裂隙双混沌之雨 RUSH!', type: 'bd_infernal_rain', count: 5, addCount: 2, cast: 1.9, name: '终极混沌之雨(躲陨石清怪!)', warn: '☄️ 终极【混沌之雨】！躲落点、断小鬼，全力 RUSH 斩杀隐藏领主乌姆布里诺斯！' },
      { t: 47.5, phase: 3, type: 'interrupt_cast', cast: 2.4, name: '终极邪能爆裂(按Q秒断!)', warn: '⚡ 最后一次【邪能爆裂】！按 [Q] 秒断完成隐藏首杀！' }
    ]
  }
];

window.BARROW_DEEPS_LOOT = {
  bd_chillhowl: [
    { id: 'chillhowl_dominion', name: '寒嚎的统治权杖', en: "Chillhowl's Dominion", slot: '主手 · 锤', ilvl: 72, rare75: true, icon: '❄️', stats: '+24 智力 · +20 耐力', effect: '装备：法术强度提高72点，冰霜与奥术暴击提高1%。' },
    { id: 'rime_plated_greaves', name: '寒霜覆甲护腿', en: 'Rime-Plated Greaves', slot: '腿部 · 板甲', ilvl: 66, icon: '🛡️', stats: '790 护甲 · +26 力量 · +24 耐力', effect: '装备：冰霜抗性提高20点，防御提高10点。' },
    { id: 'snowdrift_cloak', name: '雪堆毛皮披风', en: 'Snowdrift Fur Cloak', slot: '背部 · 披风', ilvl: 66, icon: '🧣', stats: '+18 敏捷 · +18 耐力', effect: '装备：攻击强度提高36点，致命一击提高1%。' }
  ],
  bd_tangleclaw: [
    { id: 'totem_four_elements', name: '四元素长者图腾', en: 'Totem of the Four Elements', slot: '圣物 · 图腾', ilvl: 72, rare75: true, icon: '⚡', stats: '唯一 · 萨满祭司图腾', effect: '装备：风暴打击与闪电链伤害提高8%，元素图腾法力消耗降低15%。' },
    { id: 'blackmaw_gauntlets', name: '黑木熊爪护手', en: 'Blackmaw Furbolg Gauntlets', slot: '手部 · 皮甲', ilvl: 66, icon: '🐾', stats: '+24 敏捷 · +20 耐力', effect: '装备：命中提高1%，攻击强度提高42点。' },
    { id: 'stormcall_signet', name: '唤雷者指环', en: 'Ring of Stormcalling', slot: '手指 · 戒指', ilvl: 66, icon: '💍', stats: '+16 智力 · +14 耐力', effect: '装备：自然与火焰法术强度提高34点。' }
  ],
  bd_khalith: [
    { id: 'drape_dreadspinner', name: '悬垂之丝斗篷', en: 'Silken Drape of Khalith', slot: '背部 · 披风', ilvl: 72, rare75: true, icon: '🕸️', stats: '+20 敏捷 · +18 耐力', effect: '装备：攻击强度提高44点，命中提高1%。' },
    { id: 'arrax_fang_blade', name: '育母毒牙匕首', en: "Broodweaver's Fang", slot: '单手 · 匕首', ilvl: 68, icon: '🗡️', stats: '74-138 伤害 · 速度 1.80', effect: '击中时可能：对目标施加剧毒，6秒内造成240点自然伤害。' },
    { id: 'venomweave_boots', name: '织毒软靴', en: 'Venomweave Slippers', slot: '脚部 · 布甲', ilvl: 66, icon: '👢', stats: '+20 智力 · +16 耐力', effect: '装备：法术强度提高36点，法术命中提高1%。' }
  ],
  bd_well_of_sorrow: [
    { id: 'vial_overwhelming', name: '压倒之力魔瓶', en: 'Vial of Overwhelming Power', slot: '饰品', ilvl: 74, rare75: true, icon: '🧪', stats: '唯一 · 史诗饰品', effect: '使用：法术与攻击急速提高12%，持续18秒(2分钟冷却)。' },
    { id: 'tear_of_sorrow_neck', name: '悲伤之泪项链', en: 'Pendant of the Corrupted Tear', slot: '颈部 · 项链', ilvl: 68, icon: '💧', stats: '+18 智力 · +18 耐力', effect: '装备：治疗与法术强度提高42点，每5秒恢复8点法力。' },
    { id: 'fungal_grips', name: '菌林魔泉护手', en: 'Fungal Spring Grips', slot: '手部 · 锁甲', ilvl: 66, icon: '🧤', stats: '+22 敏捷 · +18 智力 · +16 耐力', effect: '装备：致命一击提高2%。' }
  ],
  bd_amethrax: [
    { id: 'strataspike', name: '地层紫晶长矛', en: 'Strataspike', slot: '双手 · 长柄武器', ilvl: 74, rare75: true, icon: '💎', stats: '198-308 伤害 · +30 力量 · +26 耐力', effect: '装备：致命一击提高2%，护甲穿透提高120点。' },
    { id: 'geode_bulwark', name: '晶洞守护者壁垒', en: 'Geode Defender Bulwark', slot: '副手 · 盾牌', ilvl: 72, rare75: true, icon: '🛡️', stats: '2960 护甲 · +26 耐力', effect: '装备：防御提高12点，格挡值提高42点。' },
    { id: 'amethyst_belt', name: '紫晶排斥腰带', en: 'Girdle of Amethyst Expulsion', slot: '腰部 · 板甲', ilvl: 68, icon: '🎀', stats: '+24 力量 · +22 耐力', effect: '装备：命中提高1%，攻击强度提高36点。' }
  ],
  bd_dellynar: [
    { id: 'songwood_orb_staff', name: '松木星轨法杖', en: 'Staff of Songwood Orbit', slot: '双手 · 法杖', ilvl: 75, rare75: true, icon: '🔮', stats: '+34 智力 · +28 耐力', effect: '装备：法术强度提高94点，法术致命一击提高2%。' },
    { id: 'runic_tempest_bracers', name: '符文风暴护腕', en: 'Bracers of Runic Tempest', slot: '手腕 · 布甲', ilvl: 72, icon: '✨', stats: '+18 智力 · +16 耐力', effect: '装备：法术强度提高38点，法术命中提高1%。' },
    { id: 'timestop_band', name: '时间静止指环', en: 'Band of Stopped Time', slot: '手指 · 戒指', ilvl: 72, icon: '⏳', stats: '+18 敏捷 · +18 耐力', effect: '装备：攻击速度提高1%，致命一击提高1%。' }
  ],
  bd_ravus_darlissa: [
    { id: 'twin_embrace_blade', name: '双子拥抱之刃', en: 'Blade of Primal Attraction', slot: '单手 · 剑', ilvl: 75, rare75: true, icon: '⚔️', stats: '116-214 伤害 · 速度 2.50', effect: '装备：致命一击提高2%，攻击强度提高36点。' },
    { id: 'darlissa_veil', name: '达莉莎的暗影面纱', en: "Darlissa's Shadow Veil", slot: '头部 · 皮甲', ilvl: 72, icon: '🎭', stats: '+28 敏捷 · +22 耐力', effect: '装备：命中提高1%，致命一击提高2%。' },
    { id: 'passion_nova_mantle', name: '激情新星护肩', en: 'Mantle of Passion Nova', slot: '肩部 · 布甲', ilvl: 72, icon: '🟣', stats: '+24 智力 · +20 耐力', effect: '装备：暗影与火焰法术强度提高48点。' }
  ],
  bd_sonya: [
    { id: 'inverted_stopwatch', name: '倒转秒表', en: 'Inverted Stopwatch', slot: '极品 · 史诗饰品', ilvl: 78, rare75: true, icon: '⏱️', stats: '唯一 · 索尼娅标志性掉落', effect: '装备：攻击与施法速度提高1.5%，且【倒退移动速度提高200%】(倒走堪比千金马！)。' },
    { id: 'darkhallow_chest', name: '暗影之谷典狱胸甲', en: 'Breastplate of Darkhallow', slot: '胸部 · 板甲', ilvl: 75, rare75: true, icon: '🛡️', stats: '920 护甲 · +32 力量 · +28 耐力', effect: '装备：致命一击提高2%，命中提高1%。' },
    { id: 'avatar_vengeance_ring', name: '复仇化身之戒', en: 'Signet of the Vengeful Avatar', slot: '手指 · 戒指', ilvl: 74, icon: '💍', stats: '+20 智力 · +18 耐力', effect: '装备：法术强度提高42点，法术暴击提高1%。' }
  ],
  bd_umbrinoth: [
    { id: 'quelshalla_glaive', name: '奎尔沙拉，完美黑暗', en: "Quel'shalla, the Perfect Darkness", slot: '传说 · 隐藏战刃', ilvl: 85, legendary: true, icon: '🌙', stats: '132-246 伤害 · 速度 2.40 · +26 敏捷 · +24 耐力', effect: '隐藏任务线净化神兵：击中时释放暗影新星并提高攻击速度15%！' },
    { id: 'umbrinoth_hellcore', name: '乌姆布里诺斯魔核', en: 'Infernal Core of Umbrinoth', slot: '饰品', ilvl: 80, rare75: true, icon: '🔥', stats: '唯一 · 隐藏恶魔领主饰品', effect: '使用：召唤地狱火之力，法伤+175或攻强+280，持续20秒(2分钟冷却)。' },
    { id: 'legion_lord_helm', name: '军团领主战盔', en: 'Crown of the Legion Lord', slot: '头部 · 锁甲', ilvl: 78, rare75: true, icon: '👑', stats: '+30 敏捷 · +24 耐力 · +18 智力', effect: '装备：致命一击提高2%，攻击强度提高56点。' }
  ]
};

/**
 * WoW Forever：40人团本「奥妮克希亚的巢穴（Onyxia's Lair）」黑龙公主完整 P1/P2/P3 机制
 * 融合无限服改动：P2 精英【奥妮克希亚巢穴守卫】(冲击新星打断)、无火焰免疫、65%/40%转阶段、深呼吸横扫、P3 低沉咆哮恐惧+熔岩地裂
 */
window.ONYXIA_BOSSES = [
  {
    id: 'onyxia',
    index: 1,
    raidId: 'onyxia_lair',
    tankCount: 3,
    name: 'Onyxia',
    cnName: '奥妮克希亚（40人黑龙公主）',
    wing: '40人团本 · 需龙火护符进本',
    arenaTheme: 'crypt',
    spriteType: 'sylvestris',
    defaultSubSprite: 'bird',
    winHpPct: 0,
    hasInterrupt: true,  // P2 打断奥妮克希亚巢穴守卫【冲击新星】!
    hasDispel: true,     // P3 秒解【低沉咆哮】全团恐惧!
    hasTankSwap: true,   // P1/P3 龙翼打击降仇恨稳仇!
    summary: '40人史诗黑龙战（全员背包备龙火护符）：P1(100→65%)主坦拉12点北墙背对人群，全团站【龙身两侧】绝不站龙头吃【烈焰吐息】、绝不站龙尾吃【龙尾扫击】被扫进左右蛋穴！P2(65→40%)升空：8码分散躲【火球术】、清左右蛋穴雏龙、按 [Q] 秒断无限服精英【巢穴守卫·冲击新星】，见“奥妮克希亚深深地吸了一口气”立刻垂直跑出【深呼吸】全图火道！P3(40→0%)落地停手稳仇，按 [E] 秒解【低沉咆哮】群体恐惧并迅速躲开【熔岩地裂】火柱斩杀黑龙！',
    flowSteps: ['P1 地面战(100→65% · 站侧翼防头尾)', 'P2 升空(65→40% · 雏龙+守卫打断+深呼吸!)', 'P3 落地(40% · 停手稳仇+解低沉咆哮)', '终局熔岩地裂+烈焰吐息斩杀黑龙!'],
    tips: [
      '【P1(100→65%) 严守龙身两侧】：主坦 12 点北墙拉龙头朝外，绝不站正面吃【烈焰吐息】，也绝不站正后方吃【龙尾扫击】（扫飞进左右龙蛋洞会孵出成群雏龙！）；【龙翼打击】会击飞并降主坦 25% 仇恨，注意控仇！',
      '【P2(65→40%) 升空 + 深呼吸 + 无限服巢穴守卫】：①分散 8 码防【火球术】溅射；②优先击杀左右蛋穴雏龙，并按 [Q] 秒断无限服新增精英【奥妮克希亚巢穴守卫】的 12 码【冲击新星】；③屏幕大字“深深地吸了一口气”出现时，立刻观察龙头朝向，垂直向两侧狂奔躲开【深呼吸】秒杀火道！',
      '【P3(40→0%) 落地恐惧 + 熔岩地裂】：落地瞬间主坦重新归位 12 点；【低沉咆哮】触发 35 码全团恐惧，第一时间按 [E] 解除（模拟反恐/战栗图腾），紧接着立刻走位躲开脚下喷发的【熔岩地裂】火柱，全力斩杀！'
    ],
    duration: 62,
    script: [
      { t: 2.0, phase: 0, label: 'P1 地面战 (100%→65% · 站龙身两侧!)', type: 'onyxia_phase', mode: 'p1' },
      { t: 4.0, phase: 0, type: 'frontal_cone', cast: 1.8, radius: 185, angle: 1.0, name: '烈焰吐息(龙头秒杀·站侧翼!)', color: '#f97316', warn: '🔥 奥妮克希亚正面喷出【烈焰吐息】！切勿站龙头正面！' },
      { t: 8.5, phase: 0, type: 'onyxia_tail_sweep', cast: 1.7, radius: 175, angle: 1.05, name: '龙尾扫击(勿站龙尾防进蛋穴!)', warn: '🐉 注意龙尾！【龙尾扫击】即将扫向正后方，站龙身两侧防被扫进左右蛋穴！' },
      { t: 13.0, phase: 0, type: 'knock_swap', cast: 1.9, name: '龙翼打击(降25%仇恨·稳仇!)', warn: '🪽【龙翼打击】击飞主坦并降低 25% 仇恨！双坦稳仇，DPS 切勿 OT！' },
      { t: 17.5, phase: 1, label: '🛫 P2 升空战 (65%→40% · 分散/清龙/深呼吸!)', type: 'onyxia_phase', mode: 'p2', warn: '🛫 65% 进 P2！奥妮克希亚展翅升空！全团 8 码分散防【火球术】，副坦接左右蛋穴雏龙与精英守卫！' },
      { t: 20.0, phase: 1, type: 'spread_bomb', targets: ['player', 'ranged1', 'ranged2', 'melee2'], dur: 4.0, radius: 68, name: '空中火球术(8码分散防溅射!)', icon: '🔥', advice: '奥妮克希亚空中点名火球！立刻分散 >8 码！' },
      { t: 23.5, phase: 1, type: 'onyxia_lair_guard', count: 3, name: '奥妮克希亚雏龙 + 精英巢穴守卫!', warn: '🐉 左右蛋穴刷出雏龙与无限服精英【巢穴守卫】！按 [Q] 秒断守卫【冲击新星】并集火清理！' },
      { t: 29.5, phase: 1, label: '🔥 奥妮克希亚深深地吸了一口气……(深呼吸!)', type: 'onyxia_deep_breath', cast: 3.1, width: 155, dir: 'diag1', name: '深呼吸(垂直跑离全图火道!)', warn: '⚠️ 奥妮克希亚深深地吸了一口气……立刻垂直向两侧边缘狂奔离开【深呼吸】毁灭火道！' },
      { t: 35.5, phase: 1, type: 'spread_bomb', targets: ['player', 'melee1', 'ranged3', 'heal2'], dur: 3.8, radius: 68, name: '空中火球术(二连分散!)', icon: '🔥', advice: '立刻分散 8 码，准备压下地进 P3！' },
      { t: 39.5, phase: 2, label: '🛬 P3 落地决战 (40%→0% · 停手稳仇+解恐惧!)', type: 'onyxia_phase', mode: 'p3', warn: '🛬 40% 进 P3！奥妮克希亚重重落地！主坦重新拉回 12 点北墙，准备按 [E] 秒解【低沉咆哮】群体恐惧！' },
      { t: 42.5, phase: 2, type: 'dispel_debuff', targets: ['player', 'melee1', 'melee2', 'ranged1', 'ranged2', 'heal2'], dur: 6.5, isFear: true, name: '低沉咆哮(全团恐惧·按E秒解!)', icon: '😱', advice: '35码全团恐惧！立刻按 [E] 解恐（反恐/战栗图腾），紧接躲熔岩地裂！', safeAnywhere: true },
      { t: 45.2, phase: 2, type: 'ground_circles', count: 7, delay: 1.9, radius: 54, name: '熔岩地裂(恐惧后火柱喷发!)', color: '#ef4444', warn: '🌋 地面裂开喷出【熔岩地裂】火柱！立刻走出炽热岩浆裂隙！' },
      { t: 49.5, phase: 3, label: '终局 · 烈焰吐息 + 二轮恐惧地裂斩杀!', type: 'frontal_cone', cast: 1.7, radius: 185, angle: 1.0, name: 'P3 烈焰吐息(避开头前!)', color: '#f97316' },
      { t: 52.5, phase: 3, type: 'dispel_debuff', targets: ['player', 'melee2', 'ranged2', 'heal1'], dur: 6.0, isFear: true, name: '低沉咆哮(二轮恐惧!)', icon: '😱', advice: '按 [E] 秒解恐惧躲最后熔岩地裂！', safeAnywhere: true },
      { t: 55.2, phase: 3, type: 'ground_circles', count: 7, delay: 1.8, radius: 54, name: '终极熔岩地裂(躲火柱斩杀!)', color: '#ef4444', warn: '🌋 最后一波【熔岩地裂】！躲开岩浆火柱全力斩杀黑龙公主奥妮克希亚！' }
    ]
  }
];

window.ONYXIA_LOOT = {
  onyxia: [
    { id: 't2_helm_token', name: '【T2】巨龙追猎/复仇/灵风头盔兑换物', en: 'Tier 2 Helm Token', slot: 'T2 套装头盔 · 全职业兑换', ilvl: 76, rare75: true, isToken: true, icon: '👑', stats: '40人黑龙专属 T2 头盔兑换物', effect: '可兑换各职业标志性 T2 史诗头盔！' },
    { id: 'black_court_bindings', name: '黑庭护腕（3%稀有追梦）', en: 'Black Court Bindings', slot: '手腕 · 稀有追梦装', ilvl: 75, rare75: true, icon: '🌟', stats: '无限服奥妮克希亚 3% 稀有掉落', effect: '装备：法术与攻击暴击提高2%，全属性与攻强/法伤大幅提升！' },
    { id: 'deathbringer', name: '死亡召唤者', en: 'Deathbringer', slot: '单手 · 斧', ilvl: 75, rare75: true, icon: '🪓', stats: '114-213 伤害 · 速度 2.90', effect: '击中时可能：向目标发射暗影箭，造成110-140点暗影伤害。' },
    { id: 'viskag_bloodletter', name: '放血者维斯卡格', en: "Vis'kag the Bloodletter", slot: '单手 · 剑', ilvl: 75, rare75: true, icon: '🗡️', stats: '100-187 伤害 · 速度 2.60', effect: '击中时可能：造成240点致命创伤物理伤害。' },
    { id: 'broodmother_call', name: '主母的呼唤（无限服魔改饰品）', en: "Call of the Broodmother", slot: '饰品 · 治疗/法系', ilvl: 75, rare75: true, icon: '🐉', stats: '唯一 · 史诗饰品', effect: '装备：治疗与法术强度提高48点，施法有几率召唤黑龙雏龙守护队友！' },
    { id: 'head_of_onyxia', name: '奥妮克希亚的头颅', en: 'Head of Onyxia', slot: '史诗任务物品 · 龙头项链/饰品', ilvl: 76, legendary: true, icon: '🔥', stats: '触发全城【屠龙者的咆哮】史诗任务', effect: '交还主城可兑换奥妮克希亚龙牙坠饰或屠龙大师之戒！' }
  ]
};

window.WOW_RAIDS = [
  {
    id: 'hyjal',
    name: '海加尔峰',
    raidSize: 20,
    badge: '20人 · 13 Boss',
    eyebrow: 'WORLD OF WARCRAFT · BATTLE FOR MOUNT HYJAL',
    title: '海加尔峰团本机制小游戏',
    subtitle: '20人团本 · 按推荐开荒路线排序（#1–#10 易→难）· 紫色术士 / 蓝色增强萨 · 击杀必掉 2 件史诗紫装',
    bosses: window.HYJAL_BOSSES,
    loot: window.HYJAL_BOSS_LOOT,
    maxPlayable: 10
  },
  {
    id: 'barrow_deeps',
    name: '巴罗深渊（深穴）',
    raidSize: 10,
    badge: '10人 · 9 Boss',
    eyebrow: 'WORLD OF WARCRAFT · THE BARROW DEEPS',
    title: '巴罗深渊（深穴）团本机制小游戏',
    subtitle: '10人全新地底团本 · 外区前5 + 沃尔达纳尔监狱后3 + 隐藏9号恶魔领主乌姆布里诺斯 · 全部9王已开放！',
    bosses: window.BARROW_DEEPS_BOSSES,
    loot: window.BARROW_DEEPS_LOOT,
    maxPlayable: 9
  },
  {
    id: 'onyxia_lair',
    name: '奥妮克希亚的巢穴',
    raidSize: 40,
    badge: '40人 · 1 Boss',
    eyebrow: 'WORLD OF WARCRAFT · ONYXIA\'S LAIR (40-MAN)',
    title: '奥妮克希亚的巢穴（40人黑龙）',
    subtitle: '40人经典重铸团本 · 需龙火护符 · 完整 P1头尾站位 / P2升空深呼吸+无限服精英守卫 / P3恐惧熔岩地裂！',
    bosses: window.ONYXIA_BOSSES,
    loot: window.ONYXIA_LOOT,
    maxPlayable: 1
  }
];

