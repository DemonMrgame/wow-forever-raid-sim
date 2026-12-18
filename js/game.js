'use strict';

(function () {
  const RAIDS = window.WOW_RAIDS || [
    {
      id: 'hyjal',
      name: '海加尔峰',
      badge: '20人 · 13 Boss',
      eyebrow: 'WORLD OF WARCRAFT · BATTLE FOR MOUNT HYJAL',
      title: '海加尔峰团本机制小游戏',
      subtitle: '按推荐开荒路线排序（#1–#10 易→难）· 紫色术士 / 蓝色增强萨 · 击杀必掉 2 件史诗紫装（#11–#13 优化中）',
      bosses: window.HYJAL_BOSSES || [],
      loot: window.HYJAL_BOSS_LOOT || {},
      maxPlayable: 10
    }
  ];
  let activeRaidId = 'hyjal';
  try {
    const savedRaid = localStorage.getItem('hyjal_v7_raid');
    if (savedRaid && RAIDS.some((r) => r.id === savedRaid)) activeRaidId = savedRaid;
  } catch {}
  const getActiveRaid = () => RAIDS.find((r) => r.id === activeRaidId) || RAIDS[0];
  let BOSSES = getActiveRaid().bosses;
  const BOSS_LOOT = Object.assign({}, window.HYJAL_BOSS_LOOT || {}, window.BARROW_DEEPS_LOOT || {}, window.ONYXIA_LOOT || {});

  const W = 1280;
  const H = 720;
  const CX = W / 2;
  const CY = H / 2 + 26;
  // Wide full-viewport playable arena (~1020 x 540!)
  const ARX = 505;
  const ARY = 266;

  // --- Audio Engine: Low-Volume Orchestral BGM + Crisp Chinese DBM Voice Callouts ---
  let audioCtx = null;
  let muted = false;

  function ensureAudio() {
    if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state === 'suspended') audioCtx.resume();
    return audioCtx;
  }

  function sfx(freq, dur, type = 'square', vol = 0.04, slideTo = null) {
    if (muted) return;
    try {
      const ac = ensureAudio();
      const o = ac.createOscillator();
      const gain = ac.createGain();
      o.type = type;
      o.frequency.setValueAtTime(freq, ac.currentTime);
      if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, ac.currentTime + dur);
      gain.gain.setValueAtTime(vol, ac.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + dur);
      o.connect(gain);
      gain.connect(ac.destination);
      o.start();
      o.stop(ac.currentTime + dur);
    } catch {}
  }

  // Gentle-Volume Looping BGM (User's Symphonic Battle Track + Automatic Voice Ducking)
  const BGM = (function () {
    let mode = 'menu'; // 'menu' | 'battle'
    let audio = null;
    let customUrl = null;
    let duckTimer = null;
    let ducked = false;
    const VOL_MENU = 0.11;
    const VOL_BATTLE = 0.16;
    const VOL_DUCK = 0.055;

    function targetVol() {
      if (ducked) return VOL_DUCK;
      return mode === 'battle' ? VOL_BATTLE : VOL_MENU;
    }

    function ensureTrack() {
      if (!audio) {
        audio = new Audio('assets/audio/bgm.mp3');
        audio.loop = true;
        audio.preload = 'auto';
        audio.volume = targetVol();
      }
      return audio;
    }

    return {
      unlock() {
        ensureAudio();
        const a = ensureTrack();
        a.volume = targetVol();
        if (!muted && a.paused) a.play().catch(() => {});
      },
      setMode(m) {
        mode = m;
        if (audio) audio.volume = targetVol();
        if (!muted && audio && audio.paused) audio.play().catch(() => {});
      },
      duck(ms = 1150) {
        ducked = true;
        if (audio) audio.volume = VOL_DUCK;
        if (duckTimer) clearTimeout(duckTimer);
        duckTimer = setTimeout(() => {
          ducked = false;
          if (audio) audio.volume = targetVol();
        }, ms);
      },
      syncMute() {
        if (!audio) return;
        if (muted) audio.pause();
        else { audio.volume = targetVol(); audio.play().catch(() => {}); }
      },
      loadCustomFile(file) {
        if (!file) return;
        if (audio) audio.pause();
        if (customUrl) URL.revokeObjectURL(customUrl);
        customUrl = URL.createObjectURL(file);
        audio = new Audio(customUrl);
        audio.loop = true;
        audio.volume = targetVol();
        if (!muted) audio.play().catch(() => {});
      }
    };
  })();

  // Short Crisp Chinese DBM/BigWigs Raid Voice Callouts (Pre-rendered WAV + Subtle Chime)
  const VOICE = (function () {
    const FALLBACK_TXT = {
      dispel: '快驱散', spread: '快分散', drop_pool: '快放水', drop_sector: '快进扇形放圈',
      dodge: '快躲开', dodge_front: '躲开正面', interrupt: '快打断', tank_swap: '注意换嘲',
      wash_water: '快下水洗毒', boil_stop: '沸水别下', los_bridge: '进桥下卡视野', los_pillar: '躲柱子卡视野',
      stack_up: '快集合', switch_adds: '转火小怪', break_shield: '快破盾', run_center: '远离中心',
      stand_ice: '快上冰面', move_together: '全团平移', dodge_wind: '躲开飓风', dodge_green: '快出绿圈',
      kite_spirit: '注意灵魂别碰身', burn_ghost: '集火幽灵',
      starfall_ready: '星落读条准备移动', starfall_go: '走，躲星落',
      go_bridge: '中黑洞快上桥驱散', p3_blackhole: '月井全暗进入P3远离中场全力输出'
    };
    const cache = Object.create(null);
    const lastPlayed = Object.create(null);
    let currentEl = null;
    let lastAnyAt = 0;

    function getClip(key) {
      if (!cache[key]) {
        const a = new Audio(`assets/audio/voice/${key}.wav`);
        a.preload = 'auto';
        a.volume = 0.88;
        cache[key] = a;
      }
      return cache[key];
    }

    // Preload the most frequent core callouts cleanly in background
    ['dispel', 'spread', 'drop_pool', 'dodge', 'interrupt', 'dodge_front', 'drop_sector', 'starfall_ready', 'starfall_go', 'go_bridge'].forEach(getClip);

    function playChime(urgent) {
      if (urgent) {
        sfx(880, 0.08, 'triangle', 0.045, 1175);
      } else {
        sfx(660, 0.07, 'sine', 0.035, 880);
      }
    }

    return {
      cue(key, urgent = false) {
        if (muted || !key) return;
        const now = performance.now();
        if (now - (lastPlayed[key] || 0) < 1600) return;
        if (!urgent && now - lastAnyAt < 650) return;
        lastPlayed[key] = now;
        lastAnyAt = now;
        playChime(urgent);
        BGM.duck(1150);
        try {
          if (currentEl) { currentEl.pause(); currentEl.currentTime = 0; }
          const clip = getClip(key);
          clip.currentTime = 0;
          clip.volume = 0.88;
          currentEl = clip;
          clip.play().catch(() => {
            if (window.speechSynthesis && FALLBACK_TXT[key]) {
              const ut = new SpeechSynthesisUtterance(FALLBACK_TXT[key]);
              ut.lang = 'zh-CN'; ut.rate = 1.25; ut.volume = 0.85;
              window.speechSynthesis.cancel();
              window.speechSynthesis.speak(ut);
            }
          });
        } catch {}
      }
    };
  })();

  // --- Coaching Pop-Up Explanations (Boss-Specific Keys Prevent Cross-Boss Text Leaks!) ---
  const TIPS = {
    'bandalar:spread_bomb': ['班达拉尔 · 苍穹之怒 (10码排雷)', '【苍穹之怒】特效很大但真实伤害半径仅 10 码（虚线）！中点名 5 秒内跑去左上或右上【苍穹排雷】区，炸完回位。'],
    'sylvestris:spread_bomb': ['希尔维斯翠丝 · 弹射箭矢 (>11码分散!)', '【弹射箭矢】(Ricochet) 会向附近队友连续弹跳最多 20 次！远程与治疗保持 >11 码分散，近战左右分立避免连电！'],
    'stillwind:spread_bomb': ['追踪者静风 · 燃烧之刃 (8码火爆)', '【燃烧之刃】倒计时结束会炸伤周围 8 码队友，中点名先走出人群再回位！'],
    'bandalar:frontal_cone': ['班达拉尔 · 狂野挥砍 (躲头前)', '蓝色坦克已在 12 点拉背对大团，切勿走到 Boss 头前吃正面顺劈！'],
    'ancient_decay:frontal_cone': ['腐朽古树 · 腐烂吐息 (躲头前)', '双坦在 12 点背对人群并自动换嘲，切勿站入 Boss 头前绿色扇形！'],
    'stillwind:frontal_cone': ['追踪者静风 · 多重射击 (贴近横躲)', '火焰武装【多重射击】是 4 秒锥形弹幕，越贴近 Boss 越容易横向快速走出橙色锥形！'],
    'nythus:frontal_cone': ['缚梦者尼苏斯 · 凋零吐息 (躲头前)', '双坦在 10 点位自动换嘲吃吐息，大团待在 Boss 脚下与侧后方避开正面！'],
    'ancient_decay:edge_dispel': ['腐朽古树 · 真菌感染 (往左排蘑菇)', '中【真菌感染】绝不原地驱散！先沿白箭头跑到【左侧排蘑菇区】再按 [E] 驱散，留下 1.8 秒倒计时立刻走出！'],
    'battalion:edge_dispel': ['阿斯特蕾亚 · 奥术绽放 (出人群再驱)', '【奥术绽放】驱散会炸飞附近队友！先跑出大团空地再按 [E] 驱散！'],
    'anara:edge_dispel': ['阿娜拉 · P1 月光印记(退后场边) / P2 黑洞(全部上6点桥!)', 'P1 中【月光印记】向大团后方场边撤离再按 [E] 驱散留星性水；P2 点名 3 人【黑洞印记】必须【全部跑上 6 点石桥桥面】再按 [E] 驱散！'],
    'council:edge_dispel': ['荆棘议会 · 月火术 (驱散走出奥术井)', '中【月火术】按 [E] 驱散会在脚下留下奥术能量井，趁 1.8 秒倒计时立刻走开！'],
    'kathris:interrupt_cast': ['卡斯里斯 · 尖啸 (必须按 Q 秒断!)', '看到蓝色【尖啸】读条立刻按 [Q] 打断，漏断全团沉默 6 秒！'],
    'council:interrupt_cast': ['荆棘议会 · 梅芙宁静 (必须按 Q 秒断!)', '梅芙·语风正在读条【宁静】群体回血，立刻按 [Q] 打断！'],
    putrefaction_move: ['腐朽古树 · 7秒腐烂推进', '所有蘑菇都排在左侧，【腐烂】读条期间跟大团抱紧沿右侧白箭头小步推进，躲开脚下爆菇！'],
    battalion_stage: ['迷时军团 · 两轮顺次提前解锁机制', '第一轮(100→40%)与第二轮(40→0%)节奏相同：每个Boss压到40%或快死前，下一个Boss会提前解锁，必须由另一名坦克立刻嘲讽拉住！第一轮蝴蝶低于40%休眠不可攻击，第二轮由恶魔猎手先激活，接近死亡时石头人提前解锁，最后蝴蝶收尾！'],
    vaelorian_meta: ['瓦洛里安 · 恶魔变形 (10码分散)', '变身恶魔持续轰炸随机玩家【混沌攻击】(10码溅射)，全团立刻分散；变回人形清空仇恨，双坦立刻接稳！'],
    boulder_line: ['巴萨图斯 · 投掷巨石', '先按 [E] 秒解【山脉诅咒】防定身，再横向移出正面红色直线躲开秒杀巨石！'],
    prismatic_shield: ['阿斯特蕾亚 · 棱彩之盾 (高频全团脉冲+紫球!)', '阿斯特蕾亚开启护盾持续高频脉冲全团奥术伤害并环射炸团紫球！穿缝躲球同时全力集火破盾！'],
    avalanche_wave: ['巴萨图斯 · 雪崩冲击波 (全团击飞)', '巴萨图斯重砸地面将全团震荡击飞并造成物理伤害，落地后迅速归位准备躲滚石！'],
    phasic_rend: ['阿斯特蕾亚 · 相位撕裂 (到期全团爆炸!)', '阿斯特蕾亚对当前坦克叠加【相位撕裂】，效果结束将触发全团百分比奥术爆炸！双坦及时换嘲控层数、治疗提前抬血！'],
    spawn_mist_horror: ['老暮暗潜伏者 · 复生迷雾 + 扭曲痛楚!', '【遗忘迷雾恐魔】靠 Boss 太近(<30码)会触发【复生迷雾】给恐魔自身每秒回 10% 血，同时持续引导不可断全团 AoE【扭曲痛楚】！3T 必须拉离 Boss >30 码，大团立刻集火秒杀！'],
    boil_water: ['深渊者加拉里斯 · 沸腾尖啸 (红水禁下!)', '【沸腾尖啸】后外圈池水变红沸腾约 5 秒，期间严禁下水（瞬间烫死）！中【恶毒瘴气】先留在石台等沸水变蓝再跳水洗毒！'],
    gharalis_p2_ghost: ['P2 卡斯里斯幽灵 · 30秒纯木桩爆发', '巨鳄倒地后卡斯里斯从尸体浮出 30 秒且无技能！双坦拉在尸体旁，全员泡泡全力把她压至 40% 血直接通关！'],
    soul_tether: ['卡斯里斯 · 灵魂束缚 (5→8→10魂递增)', '绝不贴近 Boss 防恐惧！中【灵魂撕裂】沿白箭头跑去正南错开放魂，紫水落地有 1.8 秒缓冲立刻走开，副坦会群晕幽灵配合集火！'],
    moon_cascade: ['阿娜拉 · 月井满光 · 3连击退AOE (全团钻6点桥下!)', '中场月亮井由暗变光填满后，阿娜拉飞回中场连放 3 次致命全屏击退 AOE！此时大团刚好走到了 6 点桥旁，立刻全员【钻进 6 点石桥下】完全免疫！'],
    starfall_dance: ['阿娜拉 · 星落 (每人脚下快照 · 分散3-2-1走!)', '真实机制：【星落】在读条结束瞬间快照在【每名队员各自脚下】！保持 ≥3 码分散，听倒数 3-2-1 集体顺时针走出各自脚下的星落圈！'],
    anara_tank_fire: ['阿娜拉 · 月光/暗影之火 (坦克20码炸弹!)', '阿娜拉对当前主坦施放 20 码爆炸火印！副坦立刻换嘲，中火坦克迅速跑向人群外 20 码引爆，全员切勿靠近炸弹坦！'],
    anara_bulwark: ['阿娜拉 · 星界/暗影壁垒 (按 [X] 停手防抽蓝!)', '阿娜拉开启反伤抽蓝壁垒！攻击壁垒会抽干全团法力并反噬，立刻按 [X] 停手 4.5 秒（壁垒结束自动恢复输出）！'],
    anara_singularity: ['阿娜拉 · P3 月井全暗 · 拉离中场黑洞 RUSH!', '中场月亮井完全变暗后生成无限强吸黑洞 + 持续全团 AOE！坦克立刻把 Boss 拉离黑洞到 12 点外场，大团跟上抗住引力，在 AOE 死人/奶妈空蓝前全力 RUSH 击杀！'],
    minderel_p1_bear: ['长者敏德雷尔 · P1 奶满白熊 + 先杀双骑兵!', '长者 99% 无敌，必须把中央白熊奶满 100% 才能进 P2！先集火打掉两只高血量【月光骑兵】（躲 3-2-1 同步月光炮、远离套月神之怒Buff的骑兵），按 [Q] 断杂毛猛禽，赶在第 2 只狂暴狗熊刷出前奶满白熊！'],
    alaro_stun: ['白熊阿拉罗 · 昏迷长者窗口', '白熊满血破盾参战后会周期性咆哮【昏迷长者】4.8 秒，趁机全力 RUSH，在场上刷出第 2/3 只狂暴狗熊前打掉长者！'],
    boomerang_cyclone: ['长者敏德雷尔 · 旋流之风 (会折返!)', '旋风飞出后还会折返回来，去和回两段都要走位躲开！'],
    serrated_barbs: ['追踪者静风 · 锯齿倒钩 (6人重流血!)', '真实团本头号治疗压力点！静风对 6 名队员施加 12 秒重流血，中流血期间切勿叠加吃到多重射击或冰冻陷阱！'],
    stillwind_enrage: ['追踪者静风 · 15% 狂暴 (全力 RUSH!)', '静风血量压至 15% 触发【狂暴】，攻速与伤害暴涨！开齐大招顶住最后一波吹风完成击杀！'],
    frost_traps: ['追踪者静风 · 冰冻之箭 (3秒成型!)', '【冰冻之箭】落地 3 秒后才激活陷阱！趁倒计时跟坦克整体平移出圈，踩中已成型陷阱会被冻结晕眩！'],
    owl_howling_wind: ['追踪者静风 · 呼嚎之风 (踩冰顶风!)', '猫头鹰吹风时保持在中场：直接顶风跑或站上【蓝色安全冰面】大幅抵消击退，严防被吹下红线悬崖！'],
    council_hurricane: ['荆棘议会 · 四角分离 + 飓风向北轮转', '4 德鲁伊自带 20 码光环必须四角分离！东侧刷出 30 秒致命绿【飓风】，立刻出绿圈跟大团沿东→北弧线逆时针轮转；梅芙宁静必按 [Q] 秒断！'],
    council_barkskin: ['荆棘议会 · 树皮术 (75%减伤 · 立刻左键转火!)', '森达瑞尔周期性给随机一名德鲁伊套上【树皮术(75%减伤)】！立刻用鼠标左键点击其他无盾的德鲁伊转火，且森达瑞尔召唤的树人只控不杀！'],
    emerald_lightning_bait: ['缚梦者尼苏斯 · 3名远程外围分散吃闪电', '3 名橙色远程在外圈大分散分担【翡翠闪电】！大团在 Boss 脚下集合速救【碾压荆棘】，绝不要贴近外围远程防连锁弹跳！'],
    nythus_dream: ['缚梦者尼苏斯 · 100能量急速 + 10秒昏迷200%易伤', '100 能量【梦境涌动】击退并赋予全团 +15% 急速与无限蓝（泡泡射速大增！），紧接 10 秒昏迷承受 200% 双倍伤害，压至 10% 血过关！'],
    tank_chain_lightning: ['荒野之王 · 孤立主坦 + 根基图腾吃闪电链', '主坦孤立站最北并配萨满【⚡根基图腾】吸收闪电链，全员远离主坦 15 码防连跳炸团！'],
    lizard_charge_slam: ['荒野之王 · 野蛮猛击 (撤出15码!)', '雷霆蜥蜴冲锋落地读条砸地昏迷，立刻跑出 15 码大红圈！'],
    wk_spirits_start: ['荒野之王 · 65% 万灵之召 (红蓝连线!)', '被红蓝射线锁定的【荒野之灵】绝不可碰身（炸 10 码团灭）！绝不贪输出、远离场边防贴脸刷新，顺势把灵魂引向穿过 Boss 顺劈！'],
    assimilation_pool: ['荒野之王 · 45% P2 绿色同化圈 (踩中回血!)', '地上刷出 3 个超大绿色【同化】圈！踩中不仅扣心还会给荒野之王回复大量生命值，趁 1.6 秒缓冲立刻撤出！'],
    bd_frigid_squall: ['寒嚎 · 刺骨寒风强拉 → 狂怒重击雪堆!', 'Boss 引导强风把全团往脚下吸！全程按反方向往外猛跑，拉人结束瞬间立刻避开大红圈【狂怒重击】与留下的【雪堆】！'],
    bd_snowball: ['寒嚎 · 滚雪巨石 (横向躲避!)', '寒嚎朝远程方向滚出高伤大雪球，看到滚球轨迹立刻横向侧移！'],
    bd_totem_combo: ['长者纠爪 · 四系图腾 (火→水→风→土!)', '严格按优先级左键点杀图腾：🔥火图腾(递增全团火伤第1) → 💧水图腾(破水泡救人第2) → 🌪️风图腾(Boss攻速第3) → 🪨土图腾(拆掉瞬间小怪消失)！'],
    bd_spider_fixate: ['恐网者卡利斯 · 红线盯人风筝 (避开减速蛛网!)', '小蜘蛛红线锁定目标追击！绕大蜘蛛外圈风筝方便顺劈，绝不踩中白色【减速蛛网】！'],
    bd_power_overwhelming: ['悲伤之井 · 压倒之力 (杀小软留绿水 · 高层消层!)', '获得极速暴涨但每 1.5 秒叠 1 层递增冰伤(满 8 层暴毙)！击杀【腐化之泪】小软留下【净化绿水】，叠到 4–6 层再踩绿水清空层数！'],
    bd_amethyst_expulsion: ['阿梅斯拉克斯 · 紫晶排斥 (永久紫水晶!)', 'Boss 原地留下永久伤害紫水晶并由主坦顺时针拉走！跟随大团移动，远离所有已生成的紫色水晶！'],
    bd_arcane_orb_soak: ['德林纳尔·松木 · 奥术宝珠 A/B 组轮换分摊!', '身上【没有】奥术脆弱时进蓝色分摊圈帮吃球；吃球后挂 14 秒【+500% 奥术易伤】，下波宝珠务必远离圈外交给另一组队友！'],
    bd_primal_attraction: ['雷沃斯与达莉莎 · 原始吸引 (速打破除魅惑!)', 'Boss 魅惑队友使其走向自己！第一时间集火打破被魅惑队友的护盾解控，绝不能让他走到 Boss 脚下！'],
    bd_sonya_blink_fan: ['索尼娅 · 闪现刀扇 (立刻跑出红圈!)', '索尼娅闪现到人群旁读条释放范围【刀扇】，立刻横向移出红圈避免高额物理伤害！'],
    bd_sonya_avatar: ['索尼娅 · 22% P2 复仇化身 (99%无敌·秒转火!)', '复仇化身存活期间索尼娅 99% 减伤免疫！全团立刻转火秒杀【复仇化身】即可破除无敌斩杀索尼娅！'],
    bd_infernal_rain: ['乌姆布里诺斯 · 混沌之雨 + 邪能小鬼!', '躲开天降绿色地狱火落点！落地会刷出地狱火与读条【邪能箭】的小鬼，立刻按 [Q] 秒断并优先集火清怪！'],
    onyxia_tail_sweep: ['奥妮克希亚 · 龙尾扫击 (绝不站龙尾!)', '黑龙正后方会触发大范围【龙尾扫击】击飞！被扫进左右两侧龙蛋洞穴会瞬间孵化成群雏龙，务必始终站在龙身两侧！'],
    onyxia_lair_guard: ['无限服 P2 精英 · 奥妮克希亚巢穴守卫!', '左右蛋穴刷出雏龙与无限服强化精英【巢穴守卫】！第一时间按 [Q] 秒断守卫 12 码范围【冲击新星】并集火清怪！'],
    onyxia_deep_breath: ['奥妮克希亚 · 深呼吸 (垂直跑离全图火道!)', '听到“奥妮克希亚深深地吸了一口气……”立刻观察龙头指向，垂直向场地两侧边缘狂奔，切勿停留在横贯全场的毁灭火道中！']
  };

  // --- Clean Minimal High-Contrast Tactical Overlays (Method #1-#8, NGA #9-#13) ---
  function getTacticalOverlay(id, bossState) {
    if (id === 'bandalar') {
      return {
        markers: [],
        zones: [
          { x: CX - 195, y: CY - 105, r: 78, label: '苍穹排雷', col: '#ffdf33' },
          { x: CX + 195, y: CY - 105, r: 78, label: '苍穹排雷', col: '#ffdf33' },
          { x: CX, y: CY + 130, r: 100, label: '远程>10码', col: '#38bdf8' }
        ],
        arrows: [
          { x1: CX - 42, y1: CY - 82, x2: CX - 125, y2: CY - 102, col: '#ffdf33' },
          { x1: CX + 42, y1: CY - 82, x2: CX + 125, y2: CY - 102, col: '#ffdf33' }
        ]
      };
    }
    if (id === 'ancient_decay') {
      return {
        markers: [],
        zones: [
          { x: CX - 310, y: CY + 10, r: 100, label: '排蘑菇区', col: '#ff3b5c' }
        ],
        arrows: [
          { x1: CX - 55, y1: CY + 15, x2: CX - 210, y2: CY + 15, col: '#ffffff', label: '← 排真菌' },
          { x1: CX + 55, y1: CY + 15, x2: CX + 245, y2: CY + 15, col: '#2ee59d', label: '腐烂推进 →' }
        ]
      };
    }
    if (id === 'battalion') {
      const stage = bossState ? bossState.battalionActive : 0;
      return {
        markers: [
          { x: CX - 290, y: CY + 155, num: '🏹', sub: '' },
          { x: CX + 135, y: CY + 165, num: '🌿', sub: '' },
          { x: CX + 370, y: CY + 35, num: '🌳', sub: '' }
        ],
        zones: [],
        arrows: stage === 0
          ? [{ x1: CX + 25, y1: CY + 10, x2: CX - 135, y2: CY - 85, col: '#4ade80', label: '← 邪能火' }]
          : stage === 1
          ? [{ x1: CX - 205, y1: CY - 105, x2: CX - 35, y2: CY - 25, col: '#ffdf33', label: '躲巨石' }]
          : [{ x1: CX + 145, y1: CY - 85, x2: CX + 310, y2: CY - 155, col: '#c084fc', label: '出人群驱' }]
      };
    }
    if (id === 'gloomlurker') {
      if (g && g.gloomSearch && !g.gloomSearch.found) {
        return {
          markers: [],
          zones: [],
          arrows: []
        };
      }
      const tr = g && g.gloomSearch && g.gloomSearch.treeAnchor;
      const ml = g && g.mistLurker;
      const markers = [];
      if (tr) markers.push({ x: tr.x, y: tr.y, num: '大树', sub: '背靠树干防击退!' });
      if (ml) markers.push({ x: ml.tx || ml.x, y: ml.ty || ml.y, num: '120W', sub: '副坦近距保治疗' });
      return { markers, zones: [], arrows: [] };
    }
    if (id === 'gharalis') {
      return {
        markers: [],
        zones: [
          { x: CX, y: CY + 10, r: 105, label: '内环分散', col: '#2ee59d' }
        ],
        arrows: [
          { x1: CX - 185, y1: CY - 135, x2: CX - 55, y2: CY - 175, col: '#ffffff', label: '双T顺时针 →' },
          { x1: CX - 40, y1: CY - 178, x2: CX + 115, y2: CY - 165, col: '#ffffff' },
          { x1: CX + 130, y1: CY - 160, x2: CX + 245, y2: CY - 105, col: '#ffffff' }
        ]
      };
    }
    if (id === 'kathris') {
      const wIdx = (g && g.kathrisWaveIdx !== undefined) ? g.kathrisWaveIdx : 0;
      const waves = getKathrisWaves();
      const activeIdx = Math.min(waves.length - 1, Math.max(0, wIdx));
      const cur = waves[activeIdx];
      const anchorA = getKathrisClockwiseAngle(wIdx);
      const fromX = cur.ox + Math.cos(anchorA) * 185;
      const fromY = cur.oy + Math.sin(anchorA) * 155;
      return {
        markers: waves.map((w, i) => ({
          x: w.cx, y: w.cy,
          num: `${i + 1}扇`,
          sub: i === wIdx ? `${w.label}(${w.short})` : ''
        })),
        sectors: waves.map((w, i) => ({
          ox: w.ox, oy: w.oy, rMin: w.rMin, rMax: w.rMax,
          aStart: w.aStart, aEnd: w.aEnd,
          active: i === wIdx, done: i < wIdx,
          col: i === wIdx ? '#ffdf33' : (i < wIdx ? '#7e22ce' : '#64748b'),
          label: i === wIdx ? `⚡ 顺时针进${i + 1}号扇形(近/中/远)` : ''
        })),
        zones: [],
        arrows: wIdx < 3
          ? [{ x1: fromX, y1: fromY, x2: cur.cx + (fromX - cur.cx) * 0.25, y2: cur.cy + (fromY - cur.cy) * 0.25, col: '#ffdf33', label: '顺时针推进 →' }]
          : [{ x1: cur.cx, y1: cur.cy, x2: cur.ox + Math.cos(1.16 * Math.PI) * 195, y2: cur.oy + Math.sin(1.16 * Math.PI) * 165, col: '#2ee59d', label: '顺时针收尾 ↗' }]
      };
    }
    if (id === 'sylvestris') {
      return {
        markers: [],
        zones: [{ x: CX, y: CY + 95, r: 145, label: '分散 >11码', col: '#38bdf8' }],
        arrows: []
      };
    }
    if (id === 'anara') {
      const stops = getAnaraStops();
      const step = (g && g.anaraStep !== undefined) ? g.anaraStep : 0;
      const mw = (g && g.anaraMoonwell) || { phase: 1, progress: 0 };
      if (mw.phase === 3 || (g && g.anaraSingularityTimer > 0)) {
        return {
          markers: [
            { x: CX, y: CY - 195, num: 'RUSH', sub: '坦克把Boss拉离黑洞 · AOE前速杀!' }
          ],
          zones: [{ x: CX, y: CY, r: 68, label: 'P3 中场黑洞(强吸)', col: '#c084fc' }],
          arrows: [
            { x1: CX - 195, y1: CY - 135, x2: CX - 38, y2: CY - 190, col: '#ffdf33', label: '↗ 拉离黑洞 RUSH Boss!' }
          ]
        };
      }
      if (mw.phase === 1.5 || (g && g.anaraCascade)) {
        return {
          markers: [{ x: CX, y: CY + 218, num: '桥下', sub: '钻6点大石桥下躲3连AOE!' }],
          zones: [],
          arrows: [
            { x1: CX + 205, y1: CY + 125, x2: CX + 110, y2: CY + 206, col: '#ffdf33', label: '↙ 全团钻6点桥下!' }
          ]
        };
      }
      if (mw.phase === 2 || (bossState && bossState.subSprite === 'umbral')) {
        const cur = stops[Math.min(5, Math.max(3, step))];
        const nxt = stops[Math.min(5, Math.max(3, step) + 1)];
        const arrows = [
          { x1: cur.rx + 18, y1: cur.ry + 32, x2: CX - 85, y2: CY + 206, col: '#c084fc', label: '↘ 中黑洞全上6点桥!' }
        ];
        if (step < 5) {
          arrows.push({ x1: cur.rx, y1: cur.ry, x2: nxt.rx, y2: nxt.ry, col: '#ffdf33', label: '星落3-2-1走 ↑' });
        }
        return {
          markers: [
            { x: CX, y: CY + 218, num: '上桥', sub: '3人黑洞放6点大桥上' },
            { x: nxt.rx, y: nxt.ry, num: '下步', sub: step < 5 ? '星落前移点' : '准备进P3' }
          ],
          zones: [],
          arrows
        };
      }
      // P1: Right outer ring stepping clockwise DOWN toward the 6 o'clock stone bridge!
      const cur = stops[Math.min(2, Math.max(0, step))];
      const nxt = stops[Math.min(2, Math.max(0, step) + 1)];
      const arrows = [
        { x1: cur.rx, y1: cur.ry, x2: cur.retX, y2: cur.retY, col: '#38bdf8', label: '↗ 印记退后放星水' }
      ];
      if (step < 2) {
        arrows.push({ x1: cur.rx, y1: cur.ry, x2: nxt.rx, y2: nxt.ry, col: '#ffdf33', label: '星落3-2-1走 ↓' });
      } else {
        arrows.push({ x1: cur.rx, y1: cur.ry, x2: CX + 110, y2: CY + 206, col: '#ffdf33', label: '↙ 满光准备钻6点桥下' });
      }
      return {
        markers: [
          { x: nxt.rx, y: nxt.ry, num: step < 2 ? '下步' : '桥旁', sub: step < 2 ? '星落3-2-1走' : '准备钻6点桥下' }
        ],
        zones: [],
        arrows
      };
    }
    if (id === 'minderel') {
      const inP1 = !g || (g.whiteBear && g.whiteBear.active);
      if (inP1) {
        const riders = g ? g.adds.filter((a) => a.type === 'moon_rider' && a.hp > 0) : [];
        const markers = [];
        for (const r of riders) {
          markers.push({
            x: r.x, y: r.y - 46,
            num: (r.rageCast > 0 || r.rageTimer > 0) ? '远离' : (r.side === 'left' ? '左岛' : '右岛'),
            sub: (r.rageCast > 0 || r.rageTimer > 0) ? '50%月怒坦克风筝!' : '高血量月光骑兵'
          });
        }
        return {
          markers,
          zones: [{ x: CX, y: CY - 196, r: 54, label: '上半场黑枝捆熊·奶满进P2', col: '#2ee59d' }],
          arrows: [{ x1: CX + 430, y1: CY - 135, x2: CX + 275, y2: CY + 175, col: '#fbbf24', label: '🐻 狗熊外圈风筝' }]
        };
      }
      return {
        markers: [{ x: CX, y: CY, num: 'RUSH', sub: '中场长者破盾 · 2-3熊前速杀!' }],
        zones: [],
        arrows: [{ x1: CX + 430, y1: CY - 135, x2: CX + 275, y2: CY + 175, col: '#fbbf24', label: '🐻 坦克风筝狗熊' }]
      };
    }
    if (id === 'stillwind') {
      return {
        markers: [],
        zones: [],
        arrows: [{ x1: CX, y1: CY + 65, x2: CX, y2: CY - 55, col: '#38bdf8', label: '↑ 上冰面顶风' }]
      };
    }
    if (id === 'council') {
      // Exact Jampanos OXM 4-Corner Split + East->North Hurricane Rotation!
      return {
        markers: [],
        zones: [{ x: CX, y: CY + 10, r: 78, label: '中场治疗/远程', col: '#2ee59d' }],
        arrows: [
          { x1: CX + 270, y1: CY - 15, x2: CX + 135, y2: CY - 175, col: '#38bdf8', label: '↖ 飓风逆时针北移' }
        ]
      };
    }
    if (id === 'nythus') {
      return {
        markers: [],
        zones: [
          { x: CX + 205, y: CY + 65, r: 62, label: '脚下集合救荆棘', col: '#2ee59d' },
          { x: CX - 260, y: CY + 10, r: 95, label: '3远程分散吃闪电', col: '#38bdf8' }
        ],
        arrows: []
      };
    }
    if (id === 'wild_king') {
      return {
        markers: [],
        zones: [
          { x: CX, y: CY - 195, r: 66, label: '主T孤立·勿靠', col: '#38bdf8' }
        ],
        arrows: []
      };
    }
    return { markers: [], zones: [], arrows: [] };
  }

  // --- DOM ---
  const canvas = document.getElementById('gameCanvas');
  const ctx = canvas.getContext('2d');

  const battleHudEl = document.getElementById('battleHud');
  const menuOverlayEl = document.getElementById('menuOverlay');
  const tipOverlayEl = document.getElementById('tipOverlay');
  const pauseOverlayEl = document.getElementById('pauseOverlay');
  const endOverlayEl = document.getElementById('endOverlay');

  const playerHpFrameEl = document.getElementById('playerHpFrame');
  const playerHpFillEl = document.getElementById('playerHpFill');
  const playerHpTrailEl = document.getElementById('playerHpTrail');
  const playerHpTextEl = document.getElementById('playerHpText');
  const playerHpPctEl = document.getElementById('playerHpPct');
  const phaseCinematicEl = document.getElementById('phaseCinematic');
  const pcTagEl = document.getElementById('pcTag');
  const pcTitleEl = document.getElementById('pcTitle');
  const pcSubEl = document.getElementById('pcSub');
  const hudBossNumEl = document.getElementById('hudBossNum');
  const hudBossNameEl = document.getElementById('hudBossName');
  const hudPhasePillEl = document.getElementById('hudPhasePill');
  const hudSingleBossWrapEl = document.getElementById('hudSingleBossWrap');
  const hudMultiBossWrapEl = document.getElementById('hudMultiBossWrap');
  const hudBossHpFillEl = document.getElementById('hudBossHpFill');
  const hudBossMarkerEl = document.getElementById('hudBossMarker');
  const hudBossHpTextEl = document.getElementById('hudBossHpText');
  const paOverlayEl = document.getElementById('paOverlay');
  const qteOverlayEl = document.getElementById('qteOverlay');

  let showTips = true;
  let showGuideMap = true;
  let currentBossIdx = 0;
  let clearedMap = {};
  try { clearedMap = JSON.parse(localStorage.getItem('hyjal_v4_cleared') || '{}') || {}; } catch {}
  const difficulty = 'hard'; // 仅保留硬核模式
  const getMaxPlayable = (raid) => (raid ? raid.maxPlayable : getActiveRaid().maxPlayable);
  const isBossLocked = (b) => {
    if (!b) return true;
    const r = RAIDS.find((x) => x.id === (b.raidId || 'hyjal')) || getActiveRaid();
    return b.index > r.maxPlayable;
  };
  let randomTargets = false;
  let playerSpec = 'ranged'; // 'ranged' (紫色术士) | 'melee' (蓝色增强萨)
  let playerName = '';
  let bestMap = {};
  let lootBag = [];
  const WOW_RANDOM_NAMES = [
    '风行者·艾琳', '雷霆图腾·萨尔', '暗影织梦者', '诺达希尔之刃',
    '月影哨兵', '邪能掌控者', '风暴召唤师', '海加尔守望者',
    '逐日者·凯尔', '霜狼先知', '灰谷游侠', '星陨大术士'
  ];
  try { randomTargets = localStorage.getItem('hyjal_v5_random') === '1'; } catch {}
  try { if (localStorage.getItem('hyjal_v6_player_spec') === 'melee') playerSpec = 'melee'; } catch {}
  try { playerName = (localStorage.getItem('hyjal_v6_player_name') || '').trim(); } catch {}
  try { bestMap = JSON.parse(localStorage.getItem('hyjal_v5_best') || '{}') || {}; } catch {}
  try {
    const savedLoot = JSON.parse(localStorage.getItem('hyjal_v6_loot_bag') || '[]');
    if (Array.isArray(savedLoot)) lootBag = savedLoot;
  } catch {}

  function getDisplayName() {
    return playerName || '海加尔勇士';
  }

  let ccSelectedSpec = playerSpec;
  const heroPortraitCache = Object.create(null);
  function getHeroPortraitSrc(specKey) {
    const rel = specKey === 'melee' ? 'assets/ui/hero_shaman.jpg' : 'assets/ui/hero_warlock.jpg';
    return (window.__HYJAL_ASSETS && window.__HYJAL_ASSETS[rel]) || rel;
  }
  function drawHeroPortraitCanvas(canvas, specKey) {
    if (!canvas) return;
    const ctx2 = canvas.getContext('2d');
    const w = canvas.width, h = canvas.height;
    const cx = w / 2, cy = h / 2, r = Math.min(w, h) * 0.44;
    const isMelee = specKey === 'melee';
    const ringCol = isMelee ? '#38bdf8' : '#c084fc';
    const glowCol = isMelee ? 'rgba(56, 189, 248, 0.42)' : 'rgba(168, 85, 247, 0.42)';
    const paint = (img) => {
      ctx2.clearRect(0, 0, w, h);
      const sp = ctx2.createRadialGradient(cx, cy, r * 0.3, cx, cy, r * 1.12);
      sp.addColorStop(0, glowCol);
      sp.addColorStop(1, 'rgba(7, 10, 18, 0)');
      ctx2.fillStyle = sp;
      ctx2.beginPath(); ctx2.arc(cx, cy, r * 1.12, 0, Math.PI * 2); ctx2.fill();
      if (img && img.complete && img.naturalWidth > 0) {
        ctx2.save();
        ctx2.beginPath(); ctx2.arc(cx, cy, r, 0, Math.PI * 2); ctx2.clip();
        ctx2.drawImage(img, cx - r, cy - r, r * 2, r * 2);
        ctx2.restore();
      }
      ctx2.save();
      ctx2.beginPath(); ctx2.arc(cx, cy, r, 0, Math.PI * 2);
      ctx2.lineWidth = Math.max(2.5, w * 0.028);
      ctx2.strokeStyle = ringCol;
      ctx2.stroke();
      ctx2.beginPath(); ctx2.arc(cx, cy, r + Math.max(2, w * 0.022), 0, Math.PI * 2);
      ctx2.lineWidth = 1.4;
      ctx2.strokeStyle = 'rgba(243, 210, 125, 0.72)';
      ctx2.stroke();
      ctx2.restore();
    };
    const key = isMelee ? 'melee' : 'ranged';
    let im = heroPortraitCache[key];
    if (!im) {
      im = new Image();
      im.src = getHeroPortraitSrc(key);
      heroPortraitCache[key] = im;
    }
    paint(im);
    if (!im.complete) {
      im.addEventListener('load', () => paint(im), { once: true });
    }
  }
  function renderCharCreatePortraits() {
    drawHeroPortraitCanvas(document.getElementById('ccWarlockPort'), 'ranged');
    drawHeroPortraitCanvas(document.getElementById('ccShamanPort'), 'melee');
  }

  function openCharCreateModal() {
    const ov = document.getElementById('charCreateOverlay');
    const inp = document.getElementById('charNameInput');
    if (!ov) return;
    ccSelectedSpec = playerSpec;
    if (inp) inp.value = playerName || '';
    const rCard = document.getElementById('ccCardRanged');
    const mCard = document.getElementById('ccCardMelee');
    if (rCard) rCard.classList.toggle('active', ccSelectedSpec !== 'melee');
    if (mCard) mCard.classList.toggle('active', ccSelectedSpec === 'melee');
    ov.classList.remove('hidden');
    renderCharCreatePortraits();
    if (inp) setTimeout(() => inp.focus(), 60);
  }

  function confirmCharCreate() {
    const ov = document.getElementById('charCreateOverlay');
    const inp = document.getElementById('charNameInput');
    const raw = inp ? inp.value.trim().slice(0, 12) : '';
    playerName = raw || WOW_RANDOM_NAMES[Math.floor(Math.random() * WOW_RANDOM_NAMES.length)];
    playerSpec = ccSelectedSpec === 'melee' ? 'melee' : 'ranged';
    try {
      localStorage.setItem('hyjal_v6_player_name', playerName);
      localStorage.setItem('hyjal_v6_player_spec', playerSpec);
    } catch {}
    if (ov) ov.classList.add('hidden');
    syncPlayerSpecUi();
    renderMenu();
    BGM.unlock();
    sfx(540, 0.12, 'triangle', 0.055, 810);
  }

  function rollBossLoot(bossId) {
    const pool = (BOSS_LOOT[bossId] || []).slice();
    if (pool.length === 0) return [];
    const tokens = pool.filter((it) => it.isToken);
    const gear = pool.filter((it) => !it.isToken);
    const picked = [];
    // On Tier-token Bosses (#6 Kathris, #10 Stillwind), drop 1 T1 Token + 1 Epic Gear (exact 2 drops)!
    if (tokens.length > 0 && gear.length > 0) {
      picked.push(tokens[Math.floor(Math.random() * tokens.length)]);
      picked.push(gear[Math.floor(Math.random() * gear.length)]);
      return picked;
    }
    while (picked.length < 2 && pool.length > 0) {
      const idx = Math.floor(Math.random() * pool.length);
      picked.push(pool.splice(idx, 1)[0]);
    }
    return picked;
  }

  function updateLootBtnCount() {
    const btn = document.getElementById('menuLootBtn');
    if (btn) btn.textContent = `🎒 战利品: ${lootBag.length}`;
  }

  function openLootVault() {
    const ov = document.getElementById('lootVaultOverlay');
    const listEl = document.getElementById('lootVaultList');
    const titleEl = document.getElementById('lootVaultTitle');
    if (!ov || !listEl) return;
    if (titleEl) titleEl.textContent = `已拾取无限服团本史诗装备（共 ${lootBag.length} 件）`;
    if (lootBag.length === 0) {
      listEl.innerHTML = '<div class="loot-vault-empty">尚未拾取任何首领掉落装备。击败海加尔峰或巴罗深渊任意首领即可掉落 2 件史诗装备！</div>';
    } else {
      listEl.innerHTML = lootBag.slice().reverse().map((it) => `
        <div class="loot-item-card rolled ${it.legendary ? 'legendary' : it.rare75 ? 'rare75' : ''}">
          <div class="loot-ico">${it.icon || '💎'}</div>
          <div class="loot-info">
            <div class="loot-title-row">
              <span class="loot-name">${it.name}</span>
              <span class="loot-ilvl">装等 ${it.ilvl || 65}</span>
            </div>
            <div class="loot-slot">${it.slot} · 掉落自 ${it.bossName || '海加尔峰'}</div>
            <div class="loot-stats">${it.stats || ''}</div>
            <div class="loot-effect">${it.effect || ''}</div>
            <span class="loot-roll-tag">🎲 Roll ${it.roll || 100} 点 · 已收入背包</span>
          </div>
        </div>
      `).join('');
    }
    ov.classList.remove('hidden');
  }

  function syncPlayerSpecUi() {
    const isMelee = playerSpec === 'melee';
    const mBtn = document.getElementById('menuSpecBtn');
    if (mBtn) {
      mBtn.textContent = isMelee ? '⚡ 职业: 增强萨(近战)' : '🔮 职业: 术士(远程)';
      mBtn.classList.toggle('spec-melee', isMelee);
      mBtn.classList.toggle('spec-ranged', !isMelee);
    }
    const mCard = document.getElementById('menuSpecCard');
    if (mCard) {
      mCard.classList.toggle('spec-melee', isMelee);
      mCard.classList.toggle('spec-ranged', !isMelee);
    }
    const dName = getDisplayName();
    const mCardTitle = document.getElementById('menuSpecCardTitle');
    if (mCardTitle) mCardTitle.textContent = isMelee ? `⚡ ${dName} · 增强萨` : `🔮 ${dName} · 术士`;
    const mCardSub = document.getElementById('menuSpecCardSub');
    if (mCardSub) mCardSub.textContent = isMelee ? '点击改名 / 切换职业' : '点击改名 / 切换职业';
    const hBtn = document.getElementById('btnPlayerSpec');
    if (hBtn) {
      hBtn.textContent = isMelee ? '⚡ 增强萨(近)' : '🔮 术士(远)';
      hBtn.classList.toggle('spec-melee', isMelee);
      hBtn.classList.toggle('spec-ranged', !isMelee);
    }
    const crestEl = document.getElementById('playerCrest');
    if (crestEl) {
      crestEl.textContent = '';
      crestEl.style.backgroundImage = `url("${getHeroPortraitSrc(playerSpec)}")`;
      crestEl.style.backgroundSize = 'cover';
      crestEl.style.backgroundPosition = 'center';
      crestEl.classList.toggle('melee', isMelee);
    }
    const nameEl = document.getElementById('playerNameLabel');
    if (nameEl) nameEl.textContent = isMelee ? `★ ${dName} · 增强萨` : `★ ${dName} · 术士`;
    if (g && g.squad && g.squad[0]) {
      const p0 = g.squad[0];
      p0.spec = playerSpec;
      p0.name = `★ ${dName}`;
      p0.outOfMeleeTimer = 0;
      if (!isMelee) { p0.inMeleeRange = false; p0.meleeTarget = null; }
    }
  }
  const seenTipsGlobal = new Set();
  try {
    const savedSeen = JSON.parse(localStorage.getItem('hyjal_v6_seen_tips') || '[]');
    if (Array.isArray(savedSeen)) savedSeen.forEach((k) => seenTipsGlobal.add(k));
  } catch {}

  const keys = Object.create(null);
  const mouse = { x: CX, y: CY };
  let g = null;
  let lastNow = performance.now();

  // --- Render Pure 3D Studio Portraits in Menu ---
  function renderMenu() {
    drawHeroPortraitCanvas(document.getElementById('titleMascot'), playerSpec);
    syncPlayerSpecUi();
    updateLootBtnCount();
    const curRaid = getActiveRaid();
    BOSSES = curRaid.bosses;
    const eyebrowEl = document.getElementById('menuRaidEyebrow');
    const titleEl = document.getElementById('menuRaidTitle');
    const subEl = document.getElementById('menuRaidSub');
    if (eyebrowEl) eyebrowEl.textContent = curRaid.eyebrow;
    if (titleEl) titleEl.textContent = curRaid.title;
    if (subEl) subEl.textContent = curRaid.subtitle;
    for (const r of RAIDS) {
      const tab = document.querySelector(`.raid-tab[data-raid="${r.id}"]`);
      if (tab) tab.classList.toggle('active', r.id === curRaid.id);
      const rCleared = r.bosses.filter((b) => !isBossLocked(b) && (clearedMap[b.id] || 0) > 0).length;
      const progId = r.id === 'hyjal' ? 'raidProgHyjal' : r.id === 'barrow_deeps' ? 'raidProgBarrow' : 'raidProgOnyxia';
      const progEl = document.getElementById(progId);
      if (progEl) progEl.textContent = `${rCleared} / ${r.maxPlayable}`;
    }
    const playableCleared = BOSSES.filter((b) => !isBossLocked(b) && (clearedMap[b.id] || 0) > 0).length;
    document.getElementById('menuClearBadge').textContent = `🏆 通关: ${playableCleared} / ${curRaid.maxPlayable}`;
    const randBtn = document.getElementById('menuRandBtn');
    if (randBtn) randBtn.textContent = `🎲 随机点名: ${randomTargets ? '开' : '关'}`;
    document.getElementById('menuTipsBtn').textContent = `💡 机制弹窗: ${showTips ? '开' : '关'}`;
    document.getElementById('menuMuteBtn').textContent = muted ? '🔇 语音/音乐: 关' : '🔊 语音/音乐: 开';
    document.getElementById('btnTipsToggle').textContent = `💡 提示:${showTips ? '开' : '关'}`;
    document.getElementById('btnGuideMap').textContent = `🧭 站位图:${showGuideMap ? '开' : '关'}`;
    document.getElementById('btnMute').textContent = muted ? '🔇' : '🔊';

    const grid = document.getElementById('menuBossGrid');
    grid.classList.toggle('single-boss', BOSSES.length === 1);
    grid.innerHTML = '';
    BOSSES.forEach((b, idx) => {
      const locked = isBossLocked(b);
      const stars = clearedMap[b.id] || 0;
      const tile = document.createElement('div');
      tile.className = `boss-tile ${locked ? 'locked' : stars > 0 ? 'cleared' : ''}`;
      if (locked) tile.setAttribute('aria-disabled', 'true');

      if (b.id === 'gharalis') {
        const port = document.createElement('canvas');
        port.className = 'bt-art';
        port.width = 240; port.height = 160;
        const pctx = port.getContext('2d');
        const pal = b.portraitBg || ['#133a47', '#0b1c26', '#060a12'];
        const bgGrad = pctx.createRadialGradient(120, 74, 10, 120, 74, 115);
        bgGrad.addColorStop(0, pal[0]);
        bgGrad.addColorStop(0.55, pal[1]);
        bgGrad.addColorStop(1, pal[2]);
        pctx.fillStyle = bgGrad;
        pctx.fillRect(0, 0, 240, 160);
        if (window.HYJAL3D && HYJAL3D.requestPortrait) {
          const pSub = b.defaultSubSprite !== undefined ? b.defaultSubSprite : null;
          HYJAL3D.requestPortrait(b.spriteType || b.id, pSub, (url) => {
            const im = new Image();
            im.onload = () => {
              pctx.fillStyle = bgGrad;
              pctx.fillRect(0, 0, 240, 160);
              pctx.drawImage(im, 42, -6, 156, 156);
            };
            im.src = url;
          });
        }
        tile.appendChild(port);
      } else {
        const art = document.createElement('img');
        art.className = 'bt-art';
        art.src = (window.__HYJAL_ASSETS && window.__HYJAL_ASSETS[`assets/bosses/${b.id}.jpg`]) || `assets/bosses/${b.id}.jpg`;
        art.alt = b.cnName;
        art.loading = 'eager';
        tile.appendChild(art);
      }

      const vig = document.createElement('div');
      vig.className = 'bt-art-vignette';
      tile.appendChild(vig);

      const shortWing = (b.wing || '').replace(/^(?:Method攻略|视频精校|推荐#\d+)\s*·\s*/i, '');
      const rec = bestMap[b.id];
      const recTxt = (!locked && rec) ? `<span class="bt-record">${rec.rank} · ${rec.score}</span>` : '';
      const topBar = document.createElement('div');
      topBar.className = 'bt-top-bar';
      topBar.innerHTML = `<span class="bt-idx">#${b.index} · ${shortWing}</span>${recTxt}`;
      tile.appendChild(topBar);

      const bottomBar = document.createElement('div');
      bottomBar.className = 'bt-bottom-bar';
      bottomBar.innerHTML = `<div class="bt-name">${b.cnName}</div><div class="bt-sub" style="color:${locked ? '#64748b' : stars > 0 ? '#f3d280' : '#94a3b8'}">${locked ? '🔒 机制优化中' : stars > 0 ? '★'.repeat(stars) + ' 已通关' : '☠️ 硬核首领 · 掉 2 件紫装'}</div>`;
      tile.appendChild(bottomBar);

      if (locked) {
        const lockOv = document.createElement('div');
        lockOv.className = 'bt-lock-overlay';
        lockOv.innerHTML = '<span class="bt-lock-ico">🔒</span><span class="bt-lock-txt">机制优化中</span><span class="bt-lock-sub">暂未开放游玩</span>';
        tile.appendChild(lockOv);
      } else {
        tile.addEventListener('mouseenter', () => { if (window.HYJAL3D) HYJAL3D.preloadForBoss(b); });
        tile.addEventListener('click', () => { currentBossIdx = idx; startBoss(idx); });
      }
      grid.appendChild(tile);
    });
  }

  // --- Start Encounter with 11-Person Optimal Squad + Real Auto-Bubble Combat ---
  function startBoss(idx) {
    const cfg = BOSSES[idx];
    if (!cfg || isBossLocked(cfg)) return;
    if (window.HYJAL3D) HYJAL3D.preloadForBoss(cfg);
    menuOverlayEl.classList.add('hidden');
    pauseOverlayEl.classList.add('hidden');
    endOverlayEl.classList.add('hidden');
    tipOverlayEl.classList.add('hidden');
    battleHudEl.classList.remove('hidden');

    // Exact Raid Roster Builder: 10-man (Barrow Deeps) / 20-man (Hyjal Summit) / 40-man (Onyxia's Lair)!
    const curRaidObj = RAIDS.find((r) => r.id === (cfg.raidId || 'hyjal')) || getActiveRaid();
    const targetRaidSize = cfg.raidSize || curRaidObj.raidSize || 20;
    const squad = [
      { id: 'player',  name: `★ ${getDisplayName()}`, role: 'dps',    subRole: 'player', spec: playerSpec, isPlayer: true,  x: CX,       y: CY + 125, tx: CX,       ty: CY + 125, debuffs: [], fearTimer: 0, stunTimer: 0, speech: '', speechTimer: 0, bubbleCd: 0.20, meleeSwing: 0, meleeHand: false, stormstrikeSwing: 0, castSwing: 0, stormstrikeCd: 1.4, chainLightningCd: 3.0, chaosBoltCd: 1.8, attackFaceAng: -Math.PI / 2, inMeleeRange: false, outOfMeleeTimer: 0, seed: 0.0 },
      { id: 'tank',    name: '主坦·铁壁',  role: 'tank',   subRole: 'mt',     isPlayer: false, x: CX - 18,  y: CY - 155, tx: CX - 18,  ty: CY - 155, debuffs: [], fearTimer: 0, stunTimer: 0, speech: '', speechTimer: 0, bubbleCd: 0.55, seed: 1.1 },
      { id: 'offtank', name: '副坦·磐石',  role: 'tank',   subRole: 'ot',     isPlayer: false, x: CX + 28,  y: CY - 150, tx: CX + 28,  ty: CY - 150, debuffs: [], fearTimer: 0, stunTimer: 0, speech: '', speechTimer: 0, bubbleCd: 0.70, seed: 2.2 },
      { id: 'heal1',   name: '圣光(奶)',   role: 'healer', subRole: 'healer', isPlayer: false, x: CX - 80,  y: CY + 115, tx: CX - 80,  ty: CY + 115, debuffs: [], fearTimer: 0, stunTimer: 0, speech: '', speechTimer: 0, bubbleCd: 0.85, seed: 3.3 },
      { id: 'heal2',   name: '晨露(奶)',   role: 'healer', subRole: 'healer', isPlayer: false, x: CX + 80,  y: CY + 115, tx: CX + 80,  ty: CY + 115, debuffs: [], fearTimer: 0, stunTimer: 0, speech: '', speechTimer: 0, bubbleCd: 0.95, seed: 4.4 },
      { id: 'melee1',  name: '影刃(近)',   role: 'dps',    subRole: 'melee',  isPlayer: false, x: CX - 42,  y: CY + 45,  tx: CX - 42,  ty: CY + 45,  debuffs: [], fearTimer: 0, stunTimer: 0, speech: '', speechTimer: 0, bubbleCd: 0.42, seed: 5.5 },
      { id: 'melee2',  name: '裂甲(近)',   role: 'dps',    subRole: 'melee',  isPlayer: false, x: CX,       y: CY + 52,  tx: CX,       ty: CY + 52,  debuffs: [], fearTimer: 0, stunTimer: 0, speech: '', speechTimer: 0, bubbleCd: 0.54, seed: 6.6 },
      { id: 'melee3',  name: '狂风(近)',   role: 'dps',    subRole: 'melee',  isPlayer: false, x: CX + 42,  y: CY + 45,  tx: CX + 42,  ty: CY + 45,  debuffs: [], fearTimer: 0, stunTimer: 0, speech: '', speechTimer: 0, bubbleCd: 0.66, seed: 7.7 },
      { id: 'ranged1', name: '火球(远)',   role: 'dps',    subRole: 'ranged', isPlayer: false, x: CX - 170, y: CY + 100, tx: CX - 170, ty: CY + 100, debuffs: [], fearTimer: 0, stunTimer: 0, speech: '', speechTimer: 0, bubbleCd: 0.48, seed: 8.8 },
      { id: 'ranged2', name: '星陨(远)',   role: 'dps',    subRole: 'ranged', isPlayer: false, x: CX,       y: CY + 160, tx: CX,       ty: CY + 160, debuffs: [], fearTimer: 0, stunTimer: 0, speech: '', speechTimer: 0, bubbleCd: 0.60, seed: 9.9 }
    ];
    if (targetRaidSize > 10) {
      squad.push({ id: 'ranged3', name: '穿云(远)', role: 'dps', subRole: 'ranged', isPlayer: false, x: CX + 170, y: CY + 100, tx: CX + 170, ty: CY + 100, debuffs: [], fearTimer: 0, stunTimer: 0, speech: '', speechTimer: 0, bubbleCd: 0.72, seed: 11.0 });
    }
    if (cfg.tankCount === 3) {
      squad.push({ id: 'tank3', name: '三坦·壁垒', role: 'tank', subRole: 't3', isPlayer: false, x: CX - 56, y: CY - 148, tx: CX - 56, ty: CY - 148, debuffs: [], fearTimer: 0, stunTimer: 0, speech: '', speechTimer: 0, bubbleCd: 0.75, seed: 12.1 });
    }
    // Fill remaining slots cleanly to reach exact 20-man (Hyjal) or 40-man (Onyxia) raid size!
    if (squad.length < targetRaidSize) {
      const extraHealNames = ['白鸽(奶)', '灵泉(奶)', '圣谕(奶)', '月露(奶)', '微风(奶)', '翠芽(奶)'];
      const extraMeleeNames = ['断钢(近)', '血牙(近)', '雷斧(近)', '孤影(近)', '炽刃(近)', '破军(近)', '怒爪(近)', '寒锋(近)', '疾风(近)', '赤霄(近)'];
      const extraRangedNames = ['冰霜(远)', '暗影(远)', '炎爆(远)', '奥弹(远)', '鹰眼(远)', '星辉(远)', '灼日(远)', '虚空(远)', '月箭(远)', '秘法(远)', '烈焰(远)', '暮星(远)'];
      const need = targetRaidSize - squad.length;
      const healTarget = targetRaidSize >= 40 ? 6 : 2;
      const meleeTarget = targetRaidSize >= 40 ? 10 : 3;
      let hi = 0, mi = 0, ri = 0;
      for (let k = 0; k < need; k++) {
        let role = 'dps', subRole = 'ranged', name = '', anchorIdx = 8 + (ri % 3);
        if (hi < healTarget) {
          role = 'healer'; subRole = 'healer';
          name = extraHealNames[hi % extraHealNames.length];
          anchorIdx = 3 + (hi % 2);
          hi++;
        } else if (mi < meleeTarget) {
          role = 'dps'; subRole = 'melee';
          name = extraMeleeNames[mi % extraMeleeNames.length];
          anchorIdx = 5 + (mi % 3);
          mi++;
        } else {
          role = 'dps'; subRole = 'ranged';
          name = extraRangedNames[ri % extraRangedNames.length];
          anchorIdx = 8 + (ri % 3);
          ri++;
        }
        const ring = Math.floor(k / 8) + 1;
        const ang = (k * 2.39996) + 0.4; // Golden angle spread so extra members never overlap!
        const spreadR = subRole === 'melee' ? (24 + ring * 14) : (32 + ring * 18);
        const offX = Math.cos(ang) * spreadR;
        const offY = Math.sin(ang) * (spreadR * 0.68);
        const anc = squad[anchorIdx] || squad[1];
        const sx = anc.x + offX, sy = anc.y + offY;
        squad.push({
          id: `extra_${k}`,
          name,
          role,
          subRole,
          isPlayer: false,
          isExtraMember: true,
          extraSlot: k,
          anchorIdx,
          offX,
          offY,
          x: sx, y: sy, tx: sx, ty: sy,
          debuffs: [], fearTimer: 0, stunTimer: 0, speech: '', speechTimer: 0,
          bubbleCd: 0.45 + ((k * 0.23) % 1.4),
          seed: 13.3 + k * 1.37
        });
      }
    }
    if (cfg.rangedTanks) {
      // Council of Thorns: Tanks are Ranged Control/Kiter Tanks (Orange Archmage + Blue Tank Ring)!
      squad.forEach((u) => { if (u.role === 'tank') u.rangedTank = true; });
    }
    const tankCntEl = document.getElementById('hudTankCnt');
    if (tankCntEl) tankCntEl.textContent = cfg.rangedTanks ? `远坦×${cfg.tankCount || 3}` : `坦×${cfg.tankCount || 2}`;

    // #4 Old Gloomlurker: Random Hidden Fog Spawn + 4 Shore-Edge Knockback-Blocking Trees!
    const gloomTrees = [
      { name: '西北大树', x: CX - 310, y: CY - 166 },
      { name: '东北大树', x: CX + 310, y: CY - 166 },
      { name: '西南大树', x: CX - 351, y: CY + 102 },
      { name: '东南大树', x: CX + 351, y: CY + 102 }
    ];
    let gloomInit = null;
    if (cfg.id === 'gloomlurker') {
      const hideIdx = Math.floor(Math.random() * gloomTrees.length);
      const ht = gloomTrees[hideIdx];
      const sx = ht.x < CX ? 1 : -1;
      const sy = ht.y < CY ? 1 : -1;
      const bx = Math.round(ht.x + sx * 68);
      const by = Math.round(ht.y + sy * 46);
      // Separate 120W Mist Lurker cleanly (~235px laterally across the flank) so Boss & 120W Add NEVER crowd together while staying in healer range!
      const lx = Math.round(bx + sx * 235);
      const ly = Math.round(by + sy * 16);
      const sweepPts = [
        { x: CX - 135, y: CY + 55 },
        { x: CX - 165, y: CY - 95 },
        { x: CX + 155, y: CY - 95 },
        { x: CX + 175, y: CY + 55 },
        { x: bx, y: by }
      ];
      const startSweep = hideIdx % 4;
      const orderedWaypoints = [sweepPts[(startSweep + 1) % 4], { x: bx, y: by }];
      gloomInit = {
        found: false,
        hideIdx,
        treeAnchor: ht,
        bossHide: { x: bx, y: by },
        lurkerHide: { x: lx, y: ly },
        waypoints: orderedWaypoints,
        wpIdx: 0,
        trees: gloomTrees
      };
    }

    // Exact Method (#1-#8) & NGA (#9-#13) Opening Boss Position!
    const bossStartPos = {
      bandalar: { x: CX, y: CY - 135 },           // Method: 12点上方背对人群
      ancient_decay: { x: CX, y: CY - 100 },      // Method: 中上方原地拉背对，左排蘑菇右推腐烂
      battalion: { x: CX + 25, y: CY + 15 },      // Method: 瓦洛里安Y字中路起手往左上风筝
      gloomlurker: gloomInit ? gloomInit.bossHide : { x: CX, y: CY }, // 开局随机藏在浓雾中，全团跟坦克寻怪开怪!
      gharalis: { x: CX - 235, y: CY - 55 },      // Method: 外环靠水9-10点起手顺时针风筝
      kathris: { x: CX, y: CY - 95 },             // 大墓穴中偏北拉怪，大团随三块扇形顺时针(6点->7点半->9点->10点半)推进不走回头路!
      sylvestris: { x: CX, y: CY - 145 },         // Method: 12点石柱下方背靠柱子
      anara: { x: CX + 250, y: CY - 165 },        // 外场起手(1点外圈)，Boss中心星落3-2-1顺时针逐步向6点石桥推进!
      minderel: { x: CX, y: CY },                 // 中场开阔雪地(P1无敌不能打)；上半场黑树枝捆着待奶白熊，左右外翼水潭小岛刷双骑兵!
      stillwind: { x: CX, y: CY - 30 },
      council: { x: CX - 265, y: CY + 115 },
      nythus: { x: CX + 225, y: CY - 25 },
      wild_king: { x: CX, y: CY - 45 }
    }[cfg.id] || { x: CX, y: CY - 30 };

    const bridge = cfg.hasBridgeLos ? { x: CX, y: CY + 218, w: 310, h: 92 } : null;
    const northPillar = cfg.hasNorthPillar ? { x: CX, y: CY - ARY + 34, w: 112, h: 38 } : null;
    const pillars = cfg.hasPillars
      ? [{ x: CX - 145, y: CY - 65, r: 28 }, { x: CX + 175, y: CY + 115, r: 28 }]
      : [];
    const stump = null;

    // Method #3 Time-Lost Battalion Trio (All 3 visible on Y-crossroads with SEPARATE REAL HP & 2-cycle early-unlock!)
    const battalionTrio = cfg.hasBattalionTrio
      ? [
          { idx: 0, name: '瓦洛里安', x: CX + 25, y: CY + 15, tx: CX + 25, ty: CY + 15, homeX: CX + 25, homeY: CY + 15, fightX: CX + 25, fightY: CY + 15, state: 'active', hp: 2800, maxHp: 2800, hpPct: 100, hitFlash: 0 },
          { idx: 1, name: '巴萨图斯', x: CX - 270, y: CY - 165, tx: CX - 270, ty: CY - 165, homeX: CX - 270, homeY: CY - 165, fightX: CX - 205, fightY: CY - 105, state: 'inactive', hp: 2800, maxHp: 2800, hpPct: 100, hitFlash: 0 },
          { idx: 2, name: '阿斯特蕾亚', x: CX + 300, y: CY - 165, tx: CX + 300, ty: CY - 165, homeX: CX + 300, homeY: CY - 165, fightX: CX + 145, fightY: CY - 85, state: 'inactive', hp: 2800, maxHp: 2800, hpPct: 100, hitFlash: 0 }
        ]
      : [];

    // #4 Old Gloomlurker 8 WoW Raid World Markers Octagon (mid-ring distance so adds aren't way out on the far wall!)
    const octagonMarkers = cfg.hasOctagonMarkers
      ? [
          { icon: '💀', name: '骷髅', col: '#ffffff', ang: -Math.PI * 0.62 },
          { icon: '⭐', name: '星形', col: '#ffdf33', ang: -Math.PI * 0.38 },
          { icon: '🟠', name: '大饼', col: '#fb923c', ang: -Math.PI * 0.12 },
          { icon: '🟣', name: '紫菱', col: '#c084fc', ang: Math.PI * 0.14 },
          { icon: '🟢', name: '三角', col: '#4ade80', ang: Math.PI * 0.38 },
          { icon: '🌙', name: '月亮', col: '#bae6fd', ang: Math.PI * 0.62 },
          { icon: '🟦', name: '方块', col: '#38bdf8', ang: Math.PI * 0.88 },
          { icon: '❌', name: '红叉', col: '#ff3b5c', ang: -Math.PI * 0.88 }
        ].map((m) => ({ ...m, x: CX + Math.cos(m.ang) * 225, y: CY + Math.sin(m.ang) * 138 }))
      : [];

    // Exact Jampanos OXM 4-Corner Council of Thorns (SEPARATE REAL HP BARS!)
    const councilNodes = cfg.hasCouncilFour
      ? [
          { key: 'maev', shortName: '梅芙·语风', name: '梅芙·语风 (SW·断宁静)', x: CX - 280, y: CY + 135, hp: 2500, maxHp: 2500, hitFlash: 0 },
          { key: 'berin', shortName: '贝林·灰叶', name: '贝林·灰叶 (SE·卡柱子)', x: CX + 280, y: CY + 135, hp: 2500, maxHp: 2500, hitFlash: 0 },
          { key: 'sandarian', shortName: '森达瑞尔', name: '长者森达瑞尔 (E·风筝)', x: CX + 265, y: CY - 55, hp: 2500, maxHp: 2500, hitFlash: 0 },
          { key: 'starsong', shortName: '星歌夫人', name: '星歌夫人 (NW·远坦)', x: CX - 265, y: CY - 135, hp: 2500, maxHp: 2500, hitFlash: 0 }
        ]
      : [];

    const maxHp = 10000;
    const startPct = cfg.startHpPct ?? 100;

    g = {
      cfg,
      paused: false,
      ended: false,
      elapsed: 0,
      flowTime: 0,
      phaseIdx: 0,
      phaseLabel: cfg.flowSteps[0],
      nextEventIdx: 0,
      playerMaxHp: difficulty === 'hard' ? 8000 : 12000,
      playerHp: difficulty === 'hard' ? 8000 : 12000,
      playerHealDelay: 0,
      playerHealTick: 0,
      invuln: 0,
      invulnMax: difficulty === 'hard' ? 0.5 : 1.35,
      score: 0,
      combo: 0,
      maxCombo: 0,
      mistakes: 0,
      subtitle: null,
      introTimer: 1.6,
      flash: 0,
      shake: 0,
      goodCount: 0,
      seenTips: new Set(),
      focusedTargetId: null, // Player can click an Add/Boss/Partner to prioritize auto-bubbles!
      phaseFx: null,
      phaseBannerTimer: 0,
      bossMeleeCd: 1.45,
      lurkerMeleeCd: 1.9,
      healerCastCd: 1.8,
      vfx3d: [],
      boss: {
        x: bossStartPos.x,
        y: bossStartPos.y,
        tx: bossStartPos.x,
        ty: bossStartPos.y,
        hp: Math.round((maxHp * startPct) / 100),
        maxHp,
        facing: Math.PI / 2,
        subSprite: cfg.defaultSubSprite !== undefined ? cfg.defaultSubSprite : (cfg.id === 'wild_king' ? 'raven' : cfg.id === 'anara' ? 'lunar' : cfg.id === 'stillwind' ? 'fire' : null),
        shielded: cfg.id === 'minderel',
        vulnTimer: 0,
        stunnedTimer: 0,
        hitFlash: 0,
        meleeSwing: 0,
        cast: null,
        decaySide: 'center',
        battalionActive: 0,
        battalionCycle: 1,
        battalionWakeIdx: -1,
        battalionStageStartT: 0,
        battalionStageEndT: 21.0,
        battalionStageStartPct: 1.0,
        battalionStageEndPct: 0.40,
        gharalisAngle: -Math.PI * 0.85,
        tankSwapped: false
      },
      partner: cfg.id === 'sylvestris'
        ? { name: '风暴怨灵(角鹰兽)', modelKey: 'sylvestris_bird', x: CX + 155, y: CY - 135, tx: CX + 155, ty: CY - 135, hp: maxHp, maxHp: maxHp, shielded: true, visible: false, inSky: true, diveY: 7.4, mounted: false, mountAnim: 0, mountFromX: CX, mountFromY: CY - 145, hitFlash: 0 }
        : cfg.hasDualBoss
        ? { name: cfg.partnerName || '副首领', modelKey: cfg.partnerModelKey || 'kathris', x: cfg.dualSeparate ? CX + 225 : CX + 125, y: CY - 55, tx: cfg.dualSeparate ? CX + 225 : CX + 125, ty: CY - 55, hp: maxHp, maxHp: maxHp, shielded: false, visible: true, inSky: false, diveY: 0, mounted: false, hitFlash: 0 }
        : null,
      mistLurker: cfg.hasMistLurker ? {
        name: '浓雾潜伏者 (120万血·近距单拉不打)',
        x: gloomInit ? gloomInit.lurkerHide.x : CX - 295,
        y: gloomInit ? gloomInit.lurkerHide.y : CY + 125,
        tx: gloomInit ? gloomInit.lurkerHide.x : CX - 295,
        ty: gloomInit ? gloomInit.lurkerHide.y : CY + 125
      } : null,
      gloomSearch: gloomInit,
      whiteBear: cfg.id === 'minderel' ? { name: '白熊阿拉罗(黑树枝捆缚)', x: CX, y: CY - 196, hp: 8, maxHp: 100, active: true, awakened: false } : null,
      minderelP1: cfg.id === 'minderel' ? {
        time: 0,
        ridersSpawned: false,
        trashSpawned: false,
        bear1Spawned: false,
        bear2Spawned: false,
        cannonCd: 4.4,
        cannonCountdown: null,
        ridersClearedNotified: false,
        bear2At: 38.0
      } : null,
      owl: null,
      ghostBoss: null,
      gharalisCycle: 1,
      gharalisUnstable: 0,
      gharalisGhostHp: 12000,
      gharalisGhostMaxHp: 12000,
      gharalisMechCd: 4.5,
      gharalisBoilCd: 10.5,
      ghostFleeing: null,
      kathrisWaveIdx: 0,
      kathrisPreMove: false,
      raidDpsPenaltyTimer: 0,
      shieldGate: null,
      swapWindow: null,
      waterBoilTimer: 0,
      anaraSingularityTimer: 0,
      anaraStep: 0,
      anaraMoonwell: { phase: 1, progress: 0 },
      anaraCascade: null,
      anaraBulwark: null,
      anaraTankFire: null,
      playerHoldDps: false,
      stillwindEnraged: false,
      bdSquall: null,
      bdPower: null,
      bdOrbs: [],
      bdFixate: null,
      bdAmethystStep: 0,
      onyxiaAir: false,
      onyxiaBreath: null,
      starfallCountdown: null,
      anaraP3AoeCd: 1.8,
      nythusDreamTimer: 0,
      hasteBuffTimer: 0,
      councilHurricaneTimer: 0,
      councilHurricaneSpot: null,
      putrefactionTimer: 0,
      putrefactionTarget: null,
      putrefactionDropTick: 0,
      felTrailTimer: 0,
      felTrailTick: 0,
      windTimer: 0,
      windFromX: CX,
      windFromY: CY - 230,
      bridge,
      northPillar,
      pillars,
      stump,
      battalionTrio,
      octagonMarkers,
      councilNodes,
      squad,
      adds: [],
      hazards: [],
      icePatches: [],
      traps: [],
      bubbles: [], // REAL Auto-attack spells & bubbles!
      beams: [],
      lightningBolts: [], // Jagged Enhancement Shaman Chain Lightning arcs!
      dpsMeter: Object.create(null),
      playerSkillDmg: Object.create(null),
      combatTime: 0,
      particles: [],
      afterimages: [],
      floats: [],
      cooldowns: { dash: 0, dispel: 0, contextQ: 0 },
      bannerTimer: 0
    };

    // Initial Optimal Opening Callouts by Main Tank / Off-Tank (Method #1-#8, NGA #9-#13)!
    positionSquadOptimal(0, true);
    if (playerSpec === 'melee' && cfg.id !== 'gloomlurker' && cfg.id !== 'anara' && cfg.id !== 'minderel') {
      const mAnchor = squad[6]; // Center Melee AI teammate (behind Boss, safe from frontal cones & Kathris fear ring!)
      if (mAnchor) {
        squad[0].x = mAnchor.x + 26;
        squad[0].y = mAnchor.y + 8;
        clampToEllipse(squad[0], cfg.id === 'kathris' ? ARX + 36 : ARX - 24, cfg.id === 'kathris' ? ARY + 14 : ARY - 24);
      }
    }
    syncPlayerSpecUi();
    if (cfg.id === 'bandalar') {
      say(squad[1], '3坦开怪：我12点拉背对，两副坦身后聚树人!', 4.2);
    } else if (cfg.id === 'ancient_decay') {
      say(squad[1], '3坦轮换吐息！中真菌往左排蘑菇，腐烂往右推!', 4.5);
    } else if (cfg.id === 'battalion') {
      say(squad[1], '3坦分工：我拉当前Boss，副坦接下个Boss，三坦专拉小怪!', 4.5);
    } else if (cfg.id === 'gloomlurker') {
      squad[0].x = CX; squad[0].y = CY + 178;
      say(squad[1], '🌫️ Boss和120万大怪随机藏在迷雾里！全团跟我进雾找怪，找到后我拉到岸边大树背靠防击退！', 4.8);
      say(squad[2], '找到 120万【浓雾潜伏者】我单拉不打，但会贴近治疗射程防止断奶！', 4.6);
    } else if (cfg.id === 'gharalis') {
      say(squad[1], '双T靠水起手顺时针风筝，恶毒之咬换坦!', 4.4);
      say(squad[3], '中恶毒瘴气立刻进水秒洗，别堵通水路!', 4.4);
    } else if (cfg.id === 'kathris') {
      if (playerSpec !== 'melee') { squad[0].x = CX + 135; squad[0].y = CY + 25; }
      else { squad[0].x = CX + 28; squad[0].y = CY + 2; }
      say(squad[1], '双T 12点换遮蔽箭！看到蓝条尖啸秒断!', 4.4);
      say(squad[5], '大团跟着三块扇形【顺时针】推进(6点→7点半→9点→10点半)！放完直接顺时针往前站，别走回头路！', 4.6);
    } else if (cfg.id === 'sylvestris') {
      say(squad[1], '我背靠12点石柱抗充能射击！读条期间换嘲!', 4.4);
      say(squad[8], '3远程+2奶全场保持 >11 码分散防弹射!', 4.4);
    } else if (cfg.id === 'anara') {
      squad[0].x = CX + 205; squad[0].y = CY - 100;
      say(squad[1], '起手右外场拉怪！紧盯【星落】听3-2-1顺时针前进一步，3步正好走到 6 点石桥旁！', 4.6);
      say(squad[3], '中【月光印记】退后到外边等驱散！中场月亮井满光立刻钻 6 点桥下躲3连AOE！', 4.6);
    } else if (cfg.id === 'minderel') {
      squad[0].x = CX; squad[0].y = CY + 128;
      say(squad[1], '我上左湖小岛拉左月光骑兵！先集火左右两岛的高血量骑兵，躲 3-2-1 同步月光炮！', 4.6);
      say(squad[3], '中场长者 P1 无敌不能打！我们全力奶满中场白熊 100% 破盾进 P2！', 4.6);
    } else if (cfg.id === 'stillwind') {
      say(squad[1], '火焰武装避开我脚下燃烧之刃AoE！冰冻陷阱3秒成型跟我整体平移!', 4.5);
    } else if (cfg.id === 'council') {
      say(squad[2], '我远程减速风筝东侧森达瑞尔+树人！出飓风逆时针向北轮转!', 4.6);
      say(squad[1], '3名远程风筝坦四角隔离20码光环！梅芙宁静按Q秒断!', 4.5);
    } else if (cfg.id === 'nythus') {
      say(squad[1], '双坦外缘2层凋零吐息换嘲！出碾压荆棘最高优先救人!', 4.4);
      say(squad[10], '我们3名远程在外围分散分担翡翠闪电，别贴近我们!', 4.5);
    } else if (cfg.id === 'wild_king') {
      say(squad[1], '3坦中场换重度撕裂！蜥蜴/P2我孤立北侧配⚡根基图腾吃闪电链!', 4.6);
    }

    hudBossNumEl.textContent = `#${cfg.index}`;
    hudBossNameEl.textContent = cfg.cnName;
    if (cfg.winHpPct > 0) {
      hudBossMarkerEl.classList.remove('hidden');
      hudBossMarkerEl.style.left = `${cfg.winHpPct}%`;
    } else {
      hudBossMarkerEl.classList.add('hidden');
    }

    renderPlayerHp();
    renderFlowStepper();
    renderMechBar();
    if (phaseCinematicEl) phaseCinematicEl.classList.add('hidden');
    triggerPhaseTransition(1, cfg.flowSteps[0] || '战斗开始', `BOSS #${cfg.index} · ${cfg.cnName} · ${cfg.wing}`, getBossThemeColor(cfg.id), 'intro');
    showBanner(`▶ 最优解教学开怪：#${cfg.index} ${cfg.cnName}（角色将自动吐泡泡攻击！）`, 3.0);
    BGM.unlock();
    BGM.setMode('battle');
    sfx(440, 0.14, 'square', 0.05, 660);
  }

  function say(u, text, dur = 3.2) {
    if (!u) return;
    u.speech = text;
    u.speechTimer = dur;
    if (g) g.subtitle = { name: u.name, text, timer: dur, max: dur };
  }

  function renderPlayerHp() {
    if (!g || !playerHpFillEl) return;
    const pct = Math.max(0, Math.min(100, (g.playerHp / g.playerMaxHp) * 100));
    playerHpFillEl.style.width = `${pct.toFixed(1)}%`;
    if (playerHpTrailEl) playerHpTrailEl.style.width = `${pct.toFixed(1)}%`;
    playerHpFillEl.className = `puf-fill ${pct <= 32 ? 'crit' : pct <= 60 ? 'warn' : ''}`;
    if (playerHpFrameEl) playerHpFrameEl.classList.toggle('low-hp', pct > 0 && pct <= 35);
    if (playerHpPctEl) {
      playerHpPctEl.textContent = `${Math.ceil(pct)}%`;
      playerHpPctEl.style.color = pct <= 32 ? '#fb7185' : pct <= 60 ? '#fde047' : '#86efac';
    }
    if (playerHpTextEl) {
      playerHpTextEl.textContent = `${Math.round(g.playerHp).toLocaleString()} / ${g.playerMaxHp.toLocaleString()}`;
    }
  }

  function getBossThemeColor(id, sub) {
    if (id === 'bandalar') return '#4ade80';
    if (id === 'ancient_decay') return '#a3e635';
    if (id === 'battalion') return sub === 2 || sub === 'astrea' ? '#e879f9' : sub === 1 ? '#38bdf8' : '#4ade80';
    if (id === 'gloomlurker') return '#5eead4';
    if (id === 'gharalis') return sub === 'ghost' ? '#a855f7' : '#38bdf8';
    if (id === 'kathris') return '#c084fc';
    if (id === 'sylvestris') return '#60a5fa';
    if (id === 'anara') return sub === 'umbral' ? '#c084fc' : '#7dd3fc';
    if (id === 'minderel') return '#34d399';
    if (id === 'stillwind') return sub === 'frost' ? '#7dd3fc' : '#fb923c';
    if (id === 'council') return '#4ade80';
    if (id === 'nythus') return '#2dd4bf';
    if (id === 'wild_king') return sub === 'lizard' ? '#fbbf24' : sub === 'spider' ? '#c084fc' : sub === 'raven' ? '#818cf8' : '#34d399';
    return '#fbbf24';
  }

  function playPhaseHorn(style) {
    // Deep epic Warcraft raid brass/chime chord for phase transitions!
    const root = style === 'danger' ? 146.8 : style === 'transform' ? 196.0 : 164.8;
    sfx(root, 0.42, 'sawtooth', 0.055, root * 1.02);
    setTimeout(() => sfx(root * 1.5, 0.36, 'triangle', 0.055, root * 1.52), 90);
    setTimeout(() => sfx(root * 2.0, 0.45, 'triangle', 0.045, root * 2.04), 190);
  }

  function triggerPhaseTransition(phaseNum, title, sub, colorHex, style = 'phase') {
    if (!g) return;
    const col = colorHex || getBossThemeColor(g.cfg.id, g.boss.subSprite);
    g.phaseFx = {
      time: 0,
      maxDur: style === 'intro' ? 1.5 : 2.35,
      color: col,
      x: g.boss.x,
      y: g.boss.y,
      style
    };
    g.vfx3d.push({
      kind: 'phase_pillar',
      x: g.boss.x,
      y: g.boss.y,
      color: col,
      radius: 175,
      life: 2.1,
      maxLife: 2.1
    });
    if (style !== 'intro') {
      g.shake = Math.max(g.shake, 11);
      spawnParticles(g.boss.x, g.boss.y, col, 24, 210);
      playPhaseHorn(style);
    }
    if (phaseCinematicEl) {
      phaseCinematicEl.style.setProperty('--pc-col', col);
      if (pcTagEl) pcTagEl.textContent = style === 'transform' ? `⚡ 形态切换 · PHASE ${phaseNum}` : `✦ PHASE ${phaseNum} · 阶段转换`;
      if (pcTitleEl) pcTitleEl.textContent = title || `第 ${phaseNum} 阶段`;
      if (pcSubEl) pcSubEl.textContent = sub || g.cfg.cnName;
      phaseCinematicEl.classList.remove('hidden', 'fading');
      // Retrigger CSS entrance animation cleanly
      void phaseCinematicEl.offsetWidth;
      g.phaseBannerTimer = style === 'intro' ? 1.9 : 2.9;
    }
  }

  function renderFlowStepper() {
    // Phases & flow steps are displayed cleanly inside the 【关键机制说明】 popup; top-center keeps only Name + Phase + HP bar!
  }

  function renderMechBar() {
    // Bottom skill/dash action bar removed; WASD movement + dynamic QTE prompt on Interrupt/Dispel!
    if (qteOverlayEl) { qteOverlayEl.innerHTML = ''; qteOverlayEl.classList.add('hidden'); }
  }

  function showBanner() {
    // Teaching banner under HP bar removed per user request; all skill details live inside 【关键机制说明】!
  }

  function buildMechGuideHtml(cfg) {
    const curPhase = g ? (g.phaseIdx || 0) : 0;
    const phasesHtml = (cfg.flowSteps || [])
      .map((s, i) => `<span class="tip-phase-pill ${i < curPhase ? 'done' : i === curPhase ? 'active' : ''}">${i + 1}. ${s}${i === curPhase ? ' (当前)' : ''}</span>`)
      .join('');
    // Collect unique Boss skills & descriptions from script
    const seen = new Set();
    const skills = [];
    for (const ev of (cfg.script || [])) {
      const sName = ev.name || ev.addName;
      if (!sName || seen.has(sName)) continue;
      seen.add(sName);
      const sDesc = ev.advice || ev.warn || ev.label || '';
      skills.push({ name: sName, desc: sDesc });
    }
    const skillsHtml = skills
      .map((sk) => `<div class="tip-skill-item"><strong>${sk.name}</strong>${sk.desc ? `<span>${sk.desc}</span>` : ''}</div>`)
      .join('');
    const notesHtml = (cfg.tips || []).map((t) => `<li>${t}</li>`).join('');
    return `
      <div>
        <div class="tip-sec-title">🧭 战斗阶段流程</div>
        <div class="tip-phases">${phasesHtml}</div>
      </div>
      <div>
        <div class="tip-sec-title">📖 机制概要</div>
        <div>${cfg.summary || ''}</div>
      </div>
      ${skillsHtml ? `<div><div class="tip-sec-title">⚔️ Boss 关键技能</div><div class="tip-skill-list">${skillsHtml}</div></div>` : ''}
      <div>
        <div class="tip-sec-title">⚠️ 实战注意点</div>
        <ul class="tip-notes">${notesHtml}</ul>
      </div>
    `;
  }

  function openMechGuideModal() {
    if (!g) return;
    g.paused = true;
    const cfg = g.cfg;
    const cardEl = tipOverlayEl.querySelector('.tip-card');
    const titleEl = document.getElementById('tipTitle');
    const bodyEl = document.getElementById('tipBody');
    const detEl = document.getElementById('tipDetails');
    if (cardEl) cardEl.classList.add('tip-card-rich');
    if (titleEl) titleEl.textContent = `#${cfg.index} ${cfg.cnName} · 完整机制说明`;
    if (bodyEl) bodyEl.textContent = '';
    if (detEl) { detEl.innerHTML = buildMechGuideHtml(cfg); detEl.classList.remove('hidden'); }
    tipOverlayEl.classList.remove('hidden');
  }

  function maybeTip(k) {
    if (!g || !showTips) return;
    const bossKey = `${g.cfg.id}:${k}`;
    const key = TIPS[bossKey] ? bossKey : k;
    if (g.seenTips.has(key) || seenTipsGlobal.has(key)) return;
    const t = TIPS[key];
    if (!t) return;
    g.seenTips.add(key);
    seenTipsGlobal.add(key);
    try { localStorage.setItem('hyjal_v6_seen_tips', JSON.stringify(Array.from(seenTipsGlobal))); } catch {}
    g.paused = true;
    const cardEl = tipOverlayEl.querySelector('.tip-card');
    const titleEl = document.getElementById('tipTitle');
    const bodyEl = document.getElementById('tipBody');
    const detEl = document.getElementById('tipDetails');
    if (cardEl) cardEl.classList.remove('tip-card-rich');
    if (titleEl) titleEl.textContent = t[0];
    if (bodyEl) bodyEl.textContent = t[1];
    if (detEl) { detEl.innerHTML = ''; detEl.classList.add('hidden'); }
    tipOverlayEl.classList.remove('hidden');
    sfx(540, 0.12, 'triangle', 0.055, 800);
  }

  function spawnParticles(x, y, col, count = 8, spd = 130) {
    if (!g) return;
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = spd * (0.4 + Math.random() * 0.8);
      g.particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, size: 4 + Math.floor(Math.random() * 4), color: col, life: 0.36 + Math.random() * 0.25, maxLife: 0.62 });
    }
  }

  function addFloat(x, y, text, color = '#ffdf33', size = 17) {
    if (!g) return;
    g.floats.push({ x: x + (Math.random() - 0.5) * 26, y: y - 16, vy: -50, text, color, size, life: 0.95, maxLife: 0.95 });
  }

  const FATAL_REASON_RE = /沸腾|秒杀|星落|奇点|黑洞|吹下悬崖|摔死|碰到了身体|撞到 Boss|团灭|漏断|头前|月神瀑流|致命|即死|奥术炸团球|投掷巨石|闪电链|翡翠闪电|星涌术|野蛮猛击|未撤出|同化|月光炮|月神之怒|狂暴狗熊/;

  function loseHeart(reason, opts) {
    if (!g || g.ended) return;
    const isFatal = !!(
      difficulty === 'hard' ||
      (opts && opts.fatal) ||
      FATAL_REASON_RE.test(reason || '')
    );
    if (!isFatal && g.invuln > 0) return;

    const dmg = isFatal
      ? g.playerHp
      : (opts && opts.dmg) ? opts.dmg : Math.round(g.playerMaxHp * 0.42);
    g.playerHp = Math.max(0, g.playerHp - dmg);
    g.playerHealDelay = 2.6;
    g.invuln = isFatal ? 0 : (g.invulnMax || 1.35);
    g.mistakes = (g.mistakes || 0) + 1;
    g.combo = 0;
    g.flash = isFatal ? 1.35 : 0.9;
    g.score = Math.max(0, (g.score || 0) - (isFatal ? 100 : 40));
    g.shake = isFatal ? 20 : 12;
    const p = g.squad[0];
    spawnParticles(p.x, p.y, '#ff3b5c', isFatal ? 28 : 14, isFatal ? 220 : 160);
    addFloat(
      p.x,
      p.y - 14,
      isFatal ? `☠️ 致命秒杀! (-${Math.round(dmg).toLocaleString()})` : `-${Math.round(dmg).toLocaleString()} HP`,
      '#ff3b5c',
      isFatal ? 23 : 19
    );
    showBanner(isFatal ? `☠️ 致命技能秒杀：${reason}` : `🩸 受到重创：${reason}`, 3.4);
    renderPlayerHp();
    sfx(isFatal ? 130 : 185, isFatal ? 0.34 : 0.22, 'sawtooth', 0.085, isFatal ? 65 : 95);
    if (g.playerHp <= 0) endBoss(false, reason);
  }

  function scoreGood(x, y, text) {
    if (!g) return;
    g.goodCount++;
    g.combo = (g.combo || 0) + 1;
    if (g.combo > (g.maxCombo || 0)) g.maxCombo = g.combo;
    g.score = (g.score || 0) + 100 + Math.min(10, g.combo) * 10;
    addFloat(x, y, `★ ${text}`, '#2ee59d', 18);
    spawnParticles(x, y, '#2ee59d', 12, 145);
    sfx(660, 0.12, 'triangle', 0.065, 980);
  }

  function getBattalionTanks(activeIdx, cycle) {
    const [, mt, ot] = g.squad;
    // Seamless 2-cycle tank alternation so wakeTank of Stage N becomes bossTank of Stage N+1 with zero teleport:
    // Cycle 1: S0(MT+OT) -> S1(OT+MT) -> S2(MT+OT)
    // Cycle 2: S0(OT+MT) -> S1(MT+OT) -> S2(OT+MT)
    const swap = (cycle === 1 && activeIdx === 1) || (cycle === 2 && activeIdx !== 1);
    return { bossTank: swap ? ot : mt, wakeTank: swap ? mt : ot };
  }

  function getDesignatedAddTank() {
    if (!g) return null;
    const [, mt, ot, , , , , , , , , t3] = g.squad;
    const id = g.cfg.id;
    if (id === 'gloomlurker') return (g.boss.tankSwapped && t3) ? mt : (t3 || mt);
    if (id === 'council') return ot;
    if (t3) return t3;
    return g.boss.tankSwapped ? mt : ot;
  }

  // --- Auto-Bubble Attack Engine (Real Physical Bubbles Drive Boss HP!) ---
  function pickAutoTarget(shooter) {
    if (g.ghostFleeing) return null;
    if (g.ghostBoss) return { kind: 'ghost', ent: g.ghostBoss };
    if (g.shieldGate) return { kind: 'shield', ent: g.boss };
    // Player clicked a specific add?
    if (shooter.isPlayer && g.focusedTargetId) {
      const ad = g.adds.find((a) => a.id === g.focusedTargetId);
      if (ad) return { kind: 'add', ent: ad };
    }
    // #4 Old Gloomlurker Opening Fog Search: nobody fires bubbles before Boss & 120W add are spotted in the mist!
    if (g.cfg.id === 'gloomlurker' && g.gloomSearch && !g.gloomSearch.found) return null;
    // #4 Old Gloomlurker: Off-Tank exclusively holds aggro on the permanent 1.2M HP Mist Lurker (never killed!)
    if (g.mistLurker && shooter.id === 'offtank') {
      return { kind: 'lurker', ent: g.mistLurker };
    }
    // #9 Elder Minderel Dedicated P1/P2 Target Priority:
    // P1: Healers ALWAYS pump White Bear; Tanks hold Left/Right Riders & kite Bears; DPS/Player kill high-HP Moon Riders -> Trash -> Bear (avoiding Raging Rider in melee!) -> Bear heal!
    // P2: Full Raid RUSHES Elder Minderel before Bear #2/#3 wipes the raid (Kite Tank kites Bears; Player can still click Bear to stun/kill)!
    if (g.cfg.id === 'minderel') {
      if (g.whiteBear && g.whiteBear.active) {
        if (shooter.role === 'healer') return { kind: 'bear', ent: g.whiteBear };
        if (shooter.isPlayer && g.focusedTargetId === 'whiteBear') return { kind: 'bear', ent: g.whiteBear };
        if (shooter.id === 'tank') {
          const rL = g.adds.find((a) => a.type === 'moon_rider' && a.side === 'left' && a.hp > 0);
          if (rL) return { kind: 'add', ent: rL };
        }
        if (shooter.id === 'offtank') {
          const rR = g.adds.find((a) => a.type === 'moon_rider' && a.side === 'right' && a.hp > 0);
          if (rR) return { kind: 'add', ent: rR };
        }
        if (shooter.id === 'tank3') {
          const cb = g.adds.find((a) => a.type === 'claw_druid' && a.hp > 0);
          if (cb) return { kind: 'add', ent: cb };
          return null;
        }
        const riders = g.adds.filter((a) => a.type === 'moon_rider' && a.hp > 0);
        if (riders.length > 0) {
          const safeRider = riders.find((r) => !(r.rageCast > 0 || r.rageTimer > 0));
          if (safeRider) return { kind: 'add', ent: safeRider };
          // If all alive Riders are currently in 50% Lunar Rage being kited by Tanks, swap to Trash first!
          const trashNow = g.adds.find((a) => (a.type === 'raptor' || a.type === 'archer') && a.hp > 0);
          if (trashNow) return { kind: 'add', ent: trashNow };
          if (shooter.subRole !== 'melee' && shooter.spec !== 'melee') return { kind: 'add', ent: riders[0] };
        }
        const trash = g.adds.find((a) => (a.type === 'raptor' || a.type === 'archer') && a.hp > 0);
        if (trash) return { kind: 'add', ent: trash };
        const bear = g.adds.find((a) => a.type === 'claw_druid' && a.hp > 0);
        if (bear && !shooter.isPlayer && shooter.subRole === 'ranged') return { kind: 'add', ent: bear };
        if (shooter.isPlayer) return (bear && shooter.spec !== 'melee') ? { kind: 'add', ent: bear } : { kind: 'bear', ent: g.whiteBear };
        return null;
      } else {
        // P2: White Bear is 100% -> Boss shield shattered! Kite tank kites Bears, everyone else RUSHES Elder Minderel!
        if (shooter.id === 'tank3') {
          const cb = g.adds.find((a) => a.type === 'claw_druid' && a.hp > 0);
          if (cb) return { kind: 'add', ent: cb };
        }
        const leftover = g.adds.find((a) => a.type !== 'claw_druid' && a.hp > 0);
        if (leftover && (shooter.isPlayer || shooter.role === 'dps')) return { kind: 'add', ent: leftover };
        return { kind: 'boss', ent: g.boss };
      }
    }
    // Priority adds (Wild Spirit, Soul Mirror, Bramble, Silken Tomb, Raptor, Claw Druid, Mist Horror, Treant)
    if (g.adds.length > 0) {
      const visibleAdds = g.adds.filter((a) => !a.hiddenInFog && !a.doNotKill);
      if (visibleAdds.length > 0) {
        const meleePool = (shooter.isPlayer && shooter.spec === 'melee')
          ? visibleAdds.filter((a) => !a.zeroTouch)
          : visibleAdds;
        const pool = meleePool.length > 0 ? meleePool : visibleAdds;
        let best = pool[0], bd = Infinity;
        for (const a of pool) {
          const d = Math.hypot(a.x - shooter.x, a.y - shooter.y);
          if (d < bd) { bd = d; best = a; }
        }
        const addTank = getDesignatedAddTank();
        const isGloomBossTank = g.cfg.id === 'gloomlurker' && shooter.id === (g.boss.tankSwapped ? 'tank3' : 'tank');
        if (!isGloomBossTank && (shooter.isPlayer || shooter.role === 'dps' || shooter === addTank)) {
          // For melee player vs zeroTouch non-gate Bear (#9 P2), prefer attacking Boss unless Bear is clicked!
          if (!(shooter.isPlayer && shooter.spec === 'melee' && best.zeroTouch && !best.gate)) {
            return { kind: 'add', ent: best };
          }
        }
      }
    }
    // #7 Sylvestris + Stormwraith: Shared real HP pool!
    if (g.partner && g.partner.visible) {
      if (g.boss.shielded && !g.partner.shielded && g.partner.hp > 0) {
        return { kind: 'partner', ent: g.partner };
      }
      if (!g.boss.shielded) {
        if (g.boss.hp <= 0 && g.partner.hp > 0) return { kind: 'partner', ent: g.partner };
        if (shooter.isPlayer && shooter.spec === 'melee' && g.partner.hp > 0 && !g.focusedTargetId) {
          const dBoss = Math.hypot(g.boss.x - shooter.x, g.boss.y - shooter.y);
          const dPart = Math.hypot(g.partner.x - shooter.x, g.partner.y - shooter.y);
          return dPart < dBoss ? { kind: 'partner', ent: g.partner } : { kind: 'boss', ent: g.boss };
        }
        if (g.partner.hp > 0 && (
          shooter.id === 'offtank' || shooter.id === 'melee3' || shooter.id === 'ranged3' ||
          (shooter.isPlayer && g.focusedTargetId === 'partner')
        )) {
          return { kind: 'partner', ent: g.partner };
        }
      }
    }
    // Minderel P1: Boss 99% shielded -> Healer & Player shoot green heal bubbles at White Bear!
    if (g.whiteBear && g.whiteBear.active) {
      if (shooter.role === 'healer' || shooter.isPlayer) {
        return { kind: 'bear', ent: g.whiteBear };
      }
      return null;
    }
    // #3 Time-Lost Battalion: Sleeping bosses are UNATTACKABLE; waking boss is taunted ONLY by free wakeTank!
    if (g.battalionTrio.length === 3) {
      const { wakeTank } = getBattalionTanks(g.boss.battalionActive, g.boss.battalionCycle);
      const wIdx = g.boss.battalionWakeIdx;
      if (shooter === wakeTank && wIdx >= 0 && g.battalionTrio[wIdx] && g.battalionTrio[wIdx].state === 'waking') {
        return { kind: 'trio', ent: g.battalionTrio[wIdx] };
      }
      if (shooter.isPlayer && g.focusedTargetId && g.focusedTargetId.startsWith('trio_')) {
        const picked = g.battalionTrio[Number(g.focusedTargetId.slice(5))];
        if (picked && (picked.state === 'active' || picked.state === 'waking')) return { kind: 'trio', ent: picked };
      }
      return { kind: 'trio', ent: g.battalionTrio[g.boss.battalionActive] || g.battalionTrio[0] };
    }
    // #11 Council of Thorns: Separate real HP bars for all 4 Druids!
    if (g.cfg.hasCouncilFour) {
      if (shooter.isPlayer && g.focusedTargetId && g.focusedTargetId.startsWith('council_')) {
        const picked = g.councilNodes.find((cn) => cn.key === g.focusedTargetId.slice(8) && cn.hp > 0);
        if (picked) return { kind: 'council', ent: picked };
      }
      if (shooter.id === 'tank' && g.councilNodes[1].hp > 0) return { kind: 'council', ent: g.councilNodes[1] };
      if (shooter.id === 'offtank' && g.councilNodes[2].hp > 0) return { kind: 'council', ent: g.councilNodes[2] };
      if (shooter.id === 'tank3' && g.councilNodes[3].hp > 0) return { kind: 'council', ent: g.councilNodes[3] };
      if ((g.boss.cast && g.boss.cast.interruptible) && g.councilNodes[0].hp > 0) return { kind: 'council', ent: g.councilNodes[0] };
      const aliveNodes = g.councilNodes.filter((cn) => cn.hp > 0);
      const unshieldedNodes = aliveNodes.filter((cn) => !(cn.barkskinTimer > 0));
      const pickPool = unshieldedNodes.length > 0 ? unshieldedNodes : aliveNodes;
      if (pickPool.length > 0) {
        if (shooter.isPlayer && shooter.spec === 'melee') {
          pickPool.sort((a, b) => Math.hypot(a.x - shooter.x, a.y - shooter.y) - Math.hypot(b.x - shooter.x, b.y - shooter.y));
        } else {
          pickPool.sort((a, b) => b.hp - a.hp);
        }
        return { kind: 'council', ent: pickPool[0] };
      }
      return { kind: 'council', ent: g.councilNodes[2] };
    }
    return { kind: 'boss', ent: g.boss };
  }

  function getPlayerMeleeReach(tgt) {
    if (!tgt || !tgt.ent) return 0;
    if (tgt.kind === 'bear') return 118;
    if (tgt.kind === 'add') {
      const t = tgt.ent.type || '';
      return (t === 'moon_rider' || t === 'claw_druid' || t === 'mist_horror' || t === 'treant') ? 96 : 88;
    }
    return 112;
  }

  function recordDps(shooterId, dmg, skillName) {
    if (!g || !shooterId || !dmg || dmg <= 0) return;
    g.dpsMeter[shooterId] = (g.dpsMeter[shooterId] || 0) + dmg;
    if (shooterId === 'player' && skillName) {
      g.playerSkillDmg[skillName] = (g.playerSkillDmg[skillName] || 0) + dmg;
    }
  }

  function findChainTargets(primaryEnt, maxBounces, maxDist) {
    const candidates = [];
    const seen = new Set([primaryEnt]);
    const pushIfValid = (kind, ent) => {
      if (!ent || seen.has(ent)) return;
      if (ent.hiddenInFog) return;
      if (kind === 'add' && ent.hp <= 0) return;
      if (kind === 'trio' && (ent.state === 'inactive' || ent.state === 'dead' || ent.hp <= 0)) return;
      if (kind === 'council' && ent.hp <= 0) return;
      if (kind === 'partner' && (!ent.visible || ent.inSky || ent.shielded || ent.hp <= 0 || ent.mounted)) return;
      if (kind === 'boss' && (ent.shielded || ent.hp <= 0)) return;
      seen.add(ent);
      candidates.push({ kind, ent });
    };
    for (const ad of g.adds) pushIfValid('add', ad);
    if (g.cfg.hasCouncilFour) for (const cn of g.councilNodes) pushIfValid('council', cn);
    if (g.battalionTrio.length === 3) for (const tb of g.battalionTrio) pushIfValid('trio', tb);
    if (g.partner) pushIfValid('partner', g.partner);
    if (g.boss) pushIfValid('boss', g.boss);

    const chain = [];
    let cur = primaryEnt;
    for (let k = 0; k < maxBounces; k++) {
      let best = null, bd = maxDist;
      for (const c of candidates) {
        if (chain.some((ch) => ch.ent === c.ent)) continue;
        const d = Math.hypot(c.ent.x - cur.x, c.ent.y - cur.y);
        if (d < bd) { bd = d; best = c; }
      }
      if (!best) break;
      chain.push(best);
      cur = best.ent;
    }
    return chain;
  }

  function fireAutoBubble(shooter) {
    if (shooter.stunTimer > 0 || shooter.fearTimer > 0) return;
    if (shooter.isPlayer && g.playerHoldDps) return;
    if (!shooter.isPlayer && g.anaraBulwark && g.anaraBulwark.timer > 0) return;
    const tgt = pickAutoTarget(shooter);
    if (!tgt || !tgt.ent) return;
    const tx = tgt.ent.x, ty = tgt.ent.y;
    const ang = Math.atan2(ty - shooter.y, tx - shooter.x);
    const hasteMult = g.hasteBuffTimer > 0 ? 0.68 : 1.0;

    // 1. BLUE ENHANCEMENT SHAMAN (Melee-Only: Auto-Attack + Stormstrike + Chain Lightning!)
    if (shooter.isPlayer && shooter.spec === 'melee') {
      const reach = getPlayerMeleeReach(tgt);
      const dist = Math.hypot(tx - shooter.x, ty - shooter.y);
      shooter.meleeTarget = tgt;
      shooter.meleeReach = reach;
      if (dist > reach) {
        shooter.inMeleeRange = false;
        return; // STRICT MELEE ONLY: must stay inside melee reach to deal damage!
      }
      shooter.inMeleeRange = true;
      shooter.outOfMeleeTimer = 0;
      shooter.attackFaceAng = ang;
      const hitX = shooter.x + Math.cos(ang) * Math.min(dist, reach * 0.72);
      const hitY = shooter.y + Math.sin(ang) * Math.min(dist, reach * 0.72);

      if (tgt.kind === 'bear') {
        shooter.castSwing = 0.28;
        g.vfx3d.push({ kind: 'heal_beam', fromX: shooter.x, fromY: shooter.y, toX: tx, toY: ty, color: '#2ee59d', life: 0.34, maxLife: 0.34 });
        applyBubbleImpact({ x: hitX, y: hitY, targetKind: tgt.kind, targetEnt: tgt.ent, dmg: 74, color: '#2ee59d', isPlayer: true, shooterId: shooter.id, skillName: '治疗之涌' });
        return;
      }

      // Priority A: 风暴打击 (Stormstrike — Dual X-Cross Lightning Axes + Sky Bolt!)
      if ((shooter.stormstrikeCd || 0) <= 0) {
        shooter.stormstrikeCd = 2.65 * hasteMult;
        shooter.stormstrikeSwing = 0.36;
        const ssDmg = 228 + Math.floor(Math.random() * 24);
        const mx = (shooter.x + tx) * 0.5, my = (shooter.y + ty) * 0.5;
        g.vfx3d.push(
          { kind: 'melee_slash', x: mx, y: my, angle: ang + 0.42, scale: 1.08, color: '#38bdf8', life: 0.28, maxLife: 0.28 },
          { kind: 'melee_slash', x: mx, y: my, angle: ang - 0.42, scale: 1.08, color: '#e0f2fe', life: 0.28, maxLife: 0.28 },
          { kind: 'pillar_strike', x: tx, y: ty, radius: 52, color: '#38bdf8', life: 0.34, maxLife: 0.34 }
        );
        spawnParticles(tx, ty, '#38bdf8', 14, 155);
        sfx(440, 0.08, 'sawtooth', 0.036, 175);
        applyBubbleImpact({
          x: hitX, y: hitY, targetKind: tgt.kind, targetEnt: tgt.ent,
          dmg: ssDmg, color: '#38bdf8', isPlayer: true, isMelee: true,
          shooterId: shooter.id, skillName: '风暴打击', floatPrefix: '⚡风暴打击 ', floatSize: 18
        });
        return;
      }

      // Priority B: 闪电链 (Chain Lightning — Maelstrom instant proc bouncing up to 3 enemies!)
      if ((shooter.chainLightningCd || 0) <= 0) {
        shooter.chainLightningCd = 4.1 * hasteMult;
        shooter.castSwing = 0.30;
        const clMainDmg = 162 + Math.floor(Math.random() * 18);
        const bounces = findChainTargets(tgt.ent, 2, 275);
        const pts = [{ x: shooter.x, y: shooter.y - 10 }, { x: tx, y: ty - 8 }];
        for (const bn of bounces) pts.push({ x: bn.ent.x, y: bn.ent.y - 8 });
        g.lightningBolts.push({ points: pts, life: 0.36, maxLife: 0.36, color: '#38bdf8' });
        for (let bi = 0; bi < pts.length - 1; bi++) {
          g.beams.push({ fromX: pts[bi].x, fromY: pts[bi].y, toX: pts[bi + 1].x, toY: pts[bi + 1].y, color: '#7dd3fc', life: 0.28 });
        }
        g.vfx3d.push({ kind: 'shockwave', x: tx, y: ty, radius: 64, color: '#38bdf8', life: 0.35, maxLife: 0.35 });
        spawnParticles(tx, ty, '#7dd3fc', 11, 145);
        sfx(760, 0.11, 'sawtooth', 0.032, 320);
        applyBubbleImpact({
          x: tx, y: ty, targetKind: tgt.kind, targetEnt: tgt.ent,
          dmg: clMainDmg, color: '#7dd3fc', isPlayer: true, isMelee: true,
          shooterId: shooter.id, skillName: '闪电链', floatPrefix: '⚡闪电链 ', floatSize: 17
        });
        bounces.forEach((bn) => {
          const bDmg = 112 + Math.floor(Math.random() * 16);
          g.vfx3d.push({ kind: 'shockwave', x: bn.ent.x, y: bn.ent.y, radius: 52, color: '#38bdf8', life: 0.30, maxLife: 0.30 });
          applyBubbleImpact({
            x: bn.ent.x, y: bn.ent.y, targetKind: bn.kind, targetEnt: bn.ent,
            dmg: bDmg, color: '#7dd3fc', isPlayer: true, isMelee: true,
            shooterId: shooter.id, skillName: '闪电链', floatPrefix: '⚡弹跳 ', floatSize: 14
          });
        });
        return;
      }

      // Priority C: 近战平砍 (Dual-Wield Auto-Attack!)
      shooter.meleeSwing = 0.28;
      shooter.meleeHand = !shooter.meleeHand;
      const meleeDmg = 72 + Math.floor(Math.random() * 14);
      g.vfx3d.push({
        kind: 'melee_slash',
        x: (shooter.x + tx) * 0.5,
        y: (shooter.y + ty) * 0.5,
        angle: ang,
        scale: 0.80,
        color: shooter.meleeHand ? '#7dd3fc' : '#38bdf8',
        life: 0.22,
        maxLife: 0.22
      });
      sfx(shooter.meleeHand ? 310 : 265, 0.05, 'triangle', 0.02, 140);
      applyBubbleImpact({
        x: hitX, y: hitY, targetKind: tgt.kind, targetEnt: tgt.ent,
        dmg: meleeDmg, color: '#7dd3fc', isPlayer: true, isMelee: true,
        shooterId: shooter.id, skillName: '近战平砍'
      });
      return;
    }

    // 2. PURPLE DESTRUCTION WARLOCK (Ranged: Chaos Bolt + Incinerate!)
    if (shooter.isPlayer) {
      shooter.attackFaceAng = ang;
      shooter.castSwing = 0.32;
      if (tgt.kind === 'bear') {
        g.bubbles.push({
          x: shooter.x + Math.cos(ang) * 15, y: shooter.y + Math.sin(ang) * 15,
          vx: Math.cos(ang) * 560, vy: Math.sin(ang) * 560,
          targetKind: tgt.kind, targetEnt: tgt.ent, dmg: 76, r: 8.5, color: '#2ee59d',
          isPlayer: true, shooterId: shooter.id, skillName: '灵魂虹吸', life: 1.4
        });
        return;
      }
      if ((shooter.chaosBoltCd || 0) <= 0) {
        shooter.chaosBoltCd = 2.85 * hasteMult;
        const cbDmg = 248 + Math.floor(Math.random() * 26);
        sfx(240, 0.14, 'sawtooth', 0.032, 130);
        g.bubbles.push({
          x: shooter.x + Math.cos(ang) * 18, y: shooter.y + Math.sin(ang) * 18,
          vx: Math.cos(ang) * 485, vy: Math.sin(ang) * 485, speed: 485,
          targetKind: tgt.kind, targetEnt: tgt.ent, dmg: cbDmg, r: 13.5,
          color: '#22c55e', spellKind: 'chaos_bolt', trail: [],
          isPlayer: true, shooterId: shooter.id, skillName: '混乱箭', floatPrefix: '💚混乱箭 ', floatSize: 19,
          life: 1.8
        });
        return;
      }
      // 烧尽 (Incinerate — wavy orange/violet fel-flame stream!)
      const incDmg = 80 + Math.floor(Math.random() * 14);
      sfx(420, 0.06, 'triangle', 0.018, 280);
      g.bubbles.push({
        x: shooter.x + Math.cos(ang) * 15, y: shooter.y + Math.sin(ang) * 15,
        vx: Math.cos(ang) * 555, vy: Math.sin(ang) * 555, speed: 555,
        targetKind: tgt.kind, targetEnt: tgt.ent, dmg: incDmg, r: 9.2,
        color: '#fb923c', spellKind: 'incinerate', wavePhase: g.elapsed * 9, trail: [],
        isPlayer: true, shooterId: shooter.id, skillName: '烧尽', floatPrefix: '', floatSize: 15,
        life: 1.5
      });
      return;
    }

    // 3. AI Teammates Auto-Attack Bubbles
    const col =
      tgt.kind === 'bear' ? '#2ee59d'
      : shooter.role === 'tank' ? '#60a5fa'
      : shooter.role === 'healer' ? '#34d399'
      : shooter.subRole === 'ranged' ? '#fb923c' : '#fb7185';
    const aiDmgScale = g.squad.length >= 30 ? 0.34 : g.squad.length >= 16 ? 0.56 : 1.0;
    const dmg = Math.max(4, Math.round((shooter.role === 'dps' ? 30 : shooter.role === 'tank' ? 18 : 11) * aiDmgScale));
    g.bubbles.push({
      x: shooter.x + Math.cos(ang) * 15,
      y: shooter.y + Math.sin(ang) * 15,
      vx: Math.cos(ang) * 560,
      vy: Math.sin(ang) * 560,
      targetKind: tgt.kind,
      targetEnt: tgt.ent,
      dmg,
      r: 5.2,
      color: col,
      isPlayer: false,
      shooterId: shooter.id,
      life: 1.4
    });
  }

  // Computes the minimum Boss HP allowed at current scripted flow point so you ALWAYS see every phase!
  function getBossHpFloor() {
    const cfg = g.cfg;
    const startPct = cfg.startHpPct ?? 100;
    const endPct = cfg.winHpPct ?? 0;
    const progress = Math.min(1, g.flowTime / cfg.duration);
    // Floor trails slightly behind scripted timeline so real bubbles visibly drain HP smoothly!
    const pctFloor = startPct - (startPct - endPct) * progress;
    const gate = getActiveGateText();
    const minPct = gate ? Math.max(endPct + 4, pctFloor) : (progress < 0.99 ? Math.max(endPct + 1, pctFloor) : endPct);
    return Math.round((g.boss.maxHp * minPct) / 100);
  }

  function unlockMinderelP2() {
    if (!g || !g.whiteBear || !g.whiteBear.active) return;
    g.whiteBear.hp = 100;
    g.whiteBear.active = false;
    g.whiteBear.awakened = true;
    g.boss.shielded = false;
    if (g.minderelP1) g.minderelP1.cannonCountdown = null;
    // Clear leftover low-HP trash & stun active bears as Alaro awakens with a mighty roar!
    for (let i = g.adds.length - 1; i >= 0; i--) {
      const ad = g.adds[i];
      if (ad.type === 'raptor' || ad.type === 'archer') {
        spawnParticles(ad.x, ad.y, '#34d399', 8, 110);
        g.adds.splice(i, 1);
      } else if (ad.type === 'claw_druid') {
        ad.stunTimer = Math.max(ad.stunTimer || 0, 2.5);
      }
    }
    g.beams.push({ fromX: g.whiteBear.x, fromY: g.whiteBear.y, toX: g.boss.x, toY: g.boss.y, color: '#34d399', life: 0.9 });
    g.vfx3d.push({ kind: 'shockwave', x: g.whiteBear.x, y: g.whiteBear.y, radius: 260, color: '#34d399', life: 0.85, maxLife: 0.85 });
    const beatBear2 = g.minderelP1 && !g.minderelP1.bear2Spawned;
    scoreGood(g.whiteBear.x, g.whiteBear.y, beatBear2 ? '🐻 完美！第2只狗熊前奶满白熊进 P2!' : '🐻 白熊满血破盾 · 进入 P2!');
    g.phaseIdx = 2;
    g.phaseLabel = 'P2 白熊满血破盾 · 长者激活!';
    renderFlowStepper();
    triggerPhaseTransition(2, '🐻 P2 · 白熊满血苏醒 · 长者破盾！', '长者 99% 无敌盾破碎！赶在第 2 / 第 3 只狂暴狗熊刷出前全力 RUSH 击杀！', '#34d399', 'transform');
    say(g.squad[1], '白熊奶满 100% 进 P2 了！全团转火长者敏德雷尔，在刷出多只狗熊前全力 RUSH！', 4.8);
  }

  function applyBubbleImpact(b) {
    const ent = b.targetEnt;
    spawnParticles(b.x, b.y, b.color, b.spellKind === 'chaos_bolt' ? 14 : b.isPlayer ? 5 : 3, b.spellKind === 'chaos_bolt' ? 160 : 95);
    if (b.spellKind === 'chaos_bolt') {
      g.vfx3d.push({ kind: 'shockwave', x: ent.x, y: ent.y, radius: 68, color: '#22c55e', life: 0.36, maxLife: 0.36 });
      sfx(160, 0.12, 'sawtooth', 0.036, 90);
    }

    if (b.targetKind === 'bear') {
      if (g.whiteBear && g.whiteBear.active) {
        g.whiteBear.hp = Math.min(100, g.whiteBear.hp + (b.isPlayer ? 1.5 : 1.10));
        if (b.isPlayer) addFloat(ent.x, ent.y, '+奶白熊', '#2ee59d', 14);
        if (g.whiteBear.hp >= 100) unlockMinderelP2();
      }
      return;
    }
    if (b.targetKind === 'ghost') {
      if (g.ghostBoss && !g.ghostFleeing) {
        const minTarget = Math.round(g.ghostBoss.maxHp * 0.40);
        g.ghostBoss.hp = Math.max(minTarget, g.ghostBoss.hp - b.dmg);
        g.gharalisGhostHp = g.ghostBoss.hp;
        recordDps(b.shooterId, b.dmg, b.skillName);
        if (b.isPlayer) addFloat(ent.x, ent.y, `${b.floatPrefix || ''}${b.dmg}`, b.spellKind === 'chaos_bolt' ? '#4ade80' : '#c084fc', b.floatSize || 15);
        if (g.ghostBoss.hp <= minTarget) {
          g.phaseIdx = 3;
          renderFlowStepper();
          g.phaseLabel = '卡斯里斯 40% 血飞离战场！';
          g.ghostFleeing = { timer: 2.1, maxTimer: 2.1, startX: g.ghostBoss.x, startY: g.ghostBoss.y };
          scoreGood(ent.x, ent.y, '卡斯里斯压至 40% 血！幽灵飞离战场！');
          triggerPhaseTransition(3, '👻 卡斯里斯 40% 血飞离战场!', '“够了！你们终将在墓穴付出代价！”——加拉里斯彻底死亡，通关！', '#c084fc', 'transform');
          say(g.squad[1], '卡斯里斯 40% 血飞走了！鳄鱼彻底倒下，完美通关！', 4.0);
        }
      }
      return;
    }
    if (b.targetKind === 'shield') {
      if (g.shieldGate) {
        g.shieldGate.hp = Math.max(0, g.shieldGate.hp - b.dmg);
        g.boss.hitFlash = 0.08;
        recordDps(b.shooterId, b.dmg, b.skillName);
        if (b.isPlayer) addFloat(ent.x, ent.y, `${b.floatPrefix || '破盾-'}${b.dmg}`, '#22d3ee', b.floatSize || 15);
        if (g.shieldGate.hp <= 0) {
          g.boss.shielded = false;
          g.shieldGate = null;
          scoreGood(g.boss.x, g.boss.y, '棱彩神盾击破!');
        }
      }
      return;
    }
    if (b.targetKind === 'lurker') {
      return; // Permanent 1.1M HP Mist Lurker held by Off-Tank all fight (never killed)
    }
    if (b.targetKind === 'add') {
      if (ent.doNotKill) {
        if (b.isPlayer) addFloat(ent.x, ent.y - 12, '🌿 树人只控不杀 · 请打无盾Boss!', '#4ade80', 14);
        return;
      }
      ent.hp = Math.max(0, ent.hp - b.dmg);
      recordDps(b.shooterId, b.dmg, b.skillName);
      // #6 Kathris tight clustered souls reward real AoE cleave when bunched neatly at 6 / 7:30 / 9 o'clock!
      if (ent.type === 'soul_mirror') {
        const cleaveDmg = Math.round(b.dmg * 0.45);
        for (const other of g.adds) {
          if (other !== ent && other.type === 'soul_mirror' && other.hp > 0 && Math.hypot(other.x - ent.x, other.y - ent.y) < 175) {
            other.hp = Math.max(0, other.hp - cleaveDmg);
            recordDps(b.shooterId, cleaveDmg, b.skillName);
          }
        }
      }
      if (b.isPlayer) addFloat(ent.x, ent.y, `${b.floatPrefix || ''}${b.dmg}`, b.spellKind === 'chaos_bolt' ? '#4ade80' : b.color || '#fb923c', b.floatSize || 15);
      return;
    }
    // Multi-boss separate HP calculations!
    const mult = g.boss.vulnTimer > 0 ? 2.0 : 1.0;
    const dealt = Math.round(b.dmg * mult);
    const overallFloorRatio = getBossHpFloor() / g.boss.maxHp;

    if (b.targetKind === 'trio') {
      if (ent.state === 'inactive' || ent.state === 'dead') {
        if (b.isPlayer) addFloat(ent.x, ent.y, ent.state === 'dead' ? '☠️ 已击倒' : '💤 休眠无法攻击', '#94a3b8', 13);
        return;
      }
      if (g.boss.shielded && ent.idx === g.boss.battalionActive) {
        if (b.isPlayer) addFloat(ent.x, ent.y, '🛡️ 棱彩护盾', '#38bdf8', 13);
        return;
      }
      let floorRatio = 0.40;
      if (ent.state === 'waking') {
        floorRatio = (g.boss.battalionCycle === 2 || ent.hp / ent.maxHp <= 0.45) ? 0.36 : 0.96;
      } else {
        const span = Math.max(1, g.boss.battalionStageEndT - g.boss.battalionStageStartT);
        const sp = Math.min(1, Math.max(0, (g.flowTime - g.boss.battalionStageStartT) / span));
        floorRatio = g.boss.battalionStageStartPct - (g.boss.battalionStageStartPct - g.boss.battalionStageEndPct) * sp;
        if (g.boss.battalionCycle === 2 && ent.idx === 2 && g.flowTime >= g.cfg.duration - 0.15) floorRatio = 0;
      }
      const floorHp = Math.min(ent.hp, Math.round(ent.maxHp * floorRatio));
      ent.hp = Math.max(floorHp, ent.hp - dealt);
      ent.hpPct = Math.round((ent.hp / ent.maxHp) * 100);
      ent.hitFlash = 0.08;
      g.boss.hitFlash = 0.08;
      const totHp = g.battalionTrio.reduce((s, tb) => s + tb.hp, 0);
      const totMax = g.battalionTrio.reduce((s, tb) => s + tb.maxHp, 0);
      g.boss.hp = Math.round((totHp / totMax) * g.boss.maxHp);
      recordDps(b.shooterId, dealt, b.skillName);
      if (b.isPlayer) addFloat(ent.x, ent.y, `${b.floatPrefix || ''}${dealt}`, b.spellKind === 'chaos_bolt' ? '#4ade80' : b.color || '#ffdf33', b.floatSize || 15);
      return;
    }
    if (b.targetKind === 'council') {
      const barkMult = ent.barkskinTimer > 0 ? 0.25 : 1.0;
      const councilDealt = Math.max(1, Math.round(dealt * barkMult));
      const nodeFloor = Math.round(ent.maxHp * overallFloorRatio);
      ent.hp = Math.max(nodeFloor, ent.hp - councilDealt);
      for (const cn of g.councilNodes) { cn.hp = ent.hp; cn.hitFlash = 0.08; }
      g.boss.hp = g.councilNodes.reduce((s, cn) => s + cn.hp, 0);
      recordDps(b.shooterId, councilDealt, b.skillName);
      if (b.isPlayer) {
        if (ent.barkskinTimer > 0) addFloat(ent.x, ent.y - 10, `🛡️ 树皮-75% (${councilDealt}) · 左键转火!`, '#f59e0b', 15);
        else addFloat(ent.x, ent.y, `${b.floatPrefix || ''}${councilDealt}`, b.spellKind === 'chaos_bolt' ? '#4ade80' : b.color || '#ffdf33', b.floatSize || 15);
      }
      return;
    }
    if (b.targetKind === 'partner' && g.partner) {
      if (g.partner.shielded || g.partner.inSky) {
        if (b.isPlayer) addFloat(ent.x, ent.y, '🦅 天上无法攻击', '#38bdf8', 13);
        return;
      }
      const pFloorRatio = g.boss.shielded ? 0.60 : (g.flowTime < g.cfg.duration * 0.99 ? overallFloorRatio : 0);
      const sharedHp = Math.max(Math.round(g.boss.maxHp * pFloorRatio), g.boss.hp - dealt);
      g.boss.hp = sharedHp;
      g.partner.hp = sharedHp;
      g.partner.hitFlash = 0.08;
      recordDps(b.shooterId, dealt, b.skillName);
      if (b.isPlayer) addFloat(ent.x, ent.y, `${b.floatPrefix || ''}${dealt}`, b.spellKind === 'chaos_bolt' ? '#4ade80' : b.color || '#38bdf8', b.floatSize || 15);
      return;
    }
    // Single Boss damage!
    if (b.targetKind === 'boss' && g.anaraBulwark && g.anaraBulwark.timer > 0) {
      if (b.isPlayer) {
        g.anaraBulwark.hitCount = (g.anaraBulwark.hitCount || 0) + 1;
        g.beams.push({ fromX: ent.x, fromY: ent.y, toX: g.squad[0].x, toY: g.squad[0].y, color: '#38bdf8', life: 0.4 });
        addFloat(ent.x, ent.y - 16, '💙 壁垒抽蓝！快按 [X] 停手！', '#38bdf8', 16);
        if (g.anaraBulwark.hitCount % 3 === 0) {
          loseHeart(`未按 [X] 停手！持续攻击【${g.anaraBulwark.name}】导致法力抽干反噬！`, { dmg: Math.round(g.playerMaxHp * 0.28) });
        }
      }
      return;
    }
    if (b.targetKind === 'boss' && g.boss.shielded) {
      if (b.isPlayer) addFloat(ent.x, ent.y, g.cfg.id === 'sylvestris' ? '🛡️ 100%减伤·转火打鸟!' : '🛡️ 99%免疫', '#38bdf8', 13);
      return;
    }
    let floorHp = g.cfg.id === 'gharalis' ? 0 : getBossHpFloor();
    if (g.cfg.id === 'sylvestris' && (!g.partner || g.partner.inSky || !g.partner.visible)) {
      floorHp = Math.max(floorHp, Math.round(g.boss.maxHp * 0.80));
    }
    const crocBoost = g.cfg.id === 'gharalis' ? (1.0 + (g.gharalisUnstable || 0) * 0.25) : 1.0;
    const finalDealt = Math.round(dealt * crocBoost);
    g.boss.hp = Math.max(floorHp, g.boss.hp - finalDealt);
    if (g.cfg.id === 'sylvestris' && g.partner) g.partner.hp = g.boss.hp;
    if (g.cfg.hasDualBoss && g.partner) g.partner.hp = g.boss.hp;
    recordDps(b.shooterId, finalDealt, b.skillName);
    if (b.isPlayer) {
      const fCol = b.spellKind === 'chaos_bolt' ? '#4ade80' : (mult * crocBoost) > 1.3 ? '#ff3b5c' : (b.color || '#ffdf33');
      addFloat(ent.x, ent.y, `${b.floatPrefix || ''}${finalDealt}`, fCol, b.floatSize || ((mult * crocBoost) > 1.3 ? 19 : 15));
    }
    if (g.cfg.id === 'gharalis' && g.boss.hp <= 0 && !g.ghostBoss && !g.ghostFleeing) {
      spawnGharalisGhost();
    }
  }

  // --- Player Mechanic Interactions ---
  function triggerAction(act) {
    if (!g || g.paused || g.ended) return;
    const p = g.squad[0];
    if (p.stunTimer > 0 || p.fearTimer > 0) return;

    if (act === 'dash') {
      if (g.cooldowns.dash > 0) return;
      if (g.putrefactionTimer > 0) {
        addFloat(p.x, p.y, '⚠️ 腐烂期间别开加速!', '#ffdf33', 16);
        return;
      }
      g.cooldowns.dash = 3.0;
      let dx = 0, dy = 0;
      if (keys['KeyW'] || keys['ArrowUp']) dy -= 1;
      if (keys['KeyS'] || keys['ArrowDown']) dy += 1;
      if (keys['KeyA'] || keys['ArrowLeft']) dx -= 1;
      if (keys['KeyD'] || keys['ArrowRight']) dx += 1;
      if (dx === 0 && dy === 0) { dx = mouse.x - p.x; dy = mouse.y - p.y; }
      const len = Math.hypot(dx, dy) || 1;
      for (let s = 1; s <= 4; s++) {
        g.afterimages.push({ x: p.x + (dx / len) * s * 24, y: p.y + (dy / len) * s * 24, life: 0.25 - s * 0.04 });
      }
      p.x += (dx / len) * 118;
      p.y += (dy / len) * 118;
      spawnParticles(p.x, p.y, '#38bdf8', 10, 120);
      sfx(520, 0.12, 'triangle', 0.055, 860);
    } else if (act === 'dispel') {
      if (!g.cfg.hasDispel || g.cooldowns.dispel > 0) return;
      doDispel(null);
    } else if (act === 'contextQ') {
      if (g.cooldowns.contextQ > 0) return;
      if (g.boss.cast && g.boss.cast.interruptible) {
        const cname = g.boss.cast.name;
        g.boss.cast = null;
        g.cooldowns.contextQ = 2.8;
        scoreGood(g.boss.x, g.boss.y, `打断 ${cname}!`);
        return;
      }
      const intAdd = g.adds.find((a) => a.casting);
      if (intAdd) {
        intAdd.casting = null;
        intAdd.stunTimer = 3.0;
        g.cooldowns.contextQ = 2.8;
        scoreGood(intAdd.x, intAdd.y, `打断 ${intAdd.name}!`);
        return;
      }
      if (g.swapWindow) {
        const sname = g.swapWindow.name;
        g.swapWindow = null;
        g.boss.tankSwapped = !g.boss.tankSwapped;
        p.debuffs = p.debuffs.filter((d) => d.kind !== 'tank_swap');
        g.cooldowns.contextQ = 3.2;
        say(g.squad[2], '副坦已接稳嘲讽，主坦快消层!', 3.0);
        scoreGood(g.boss.x, g.boss.y, `双坦换嘲成功(${sname})!`);
        return;
      }
      addFloat(p.x, p.y, '当前无需打断/换嘲', '#94a3b8', 14);
    }
  }

  function doDispel(clickedUnit) {
    let target = clickedUnit && clickedUnit.debuffs.some((d) => d.dispellable) ? clickedUnit : null;
    if (!target) target = g.squad.find((u) => u.debuffs.some((d) => d.dispellable));
    if (!target) { addFloat(g.squad[0].x, g.squad[0].y, '暂无可驱散目标', '#94a3b8', 14); return; }
    g.cooldowns.dispel = 1.1;
    const dIdx = target.debuffs.findIndex((d) => d.dispellable);
    const deb = target.debuffs[dIdx];

    if (deb.kind === 'chain_bloom') {
      target.debuffs.splice(dIdx, 1);
      if (deb.hops > 1) {
        const others = g.squad.filter((u) => u.id !== target.id);
        const next = others[Math.floor(Math.random() * others.length)];
        next.debuffs.push({ ...deb, hops: deb.hops - 1, dur: 5.5, maxDur: 5.5 });
        g.beams.push({ fromX: target.x, fromY: target.y, toX: next.x, toY: next.y, color: '#c084fc', life: 0.4 });
        addFloat(next.x, next.y, `跳至${next.name} (剩${deb.hops - 1}驱)`, '#c084fc', 16);
      } else {
        scoreGood(target.x, target.y, '奥术绽放彻底消除!');
      }
      return;
    }

    target.debuffs.splice(dIdx, 1);
    if (deb.kind === 'edge_dispel') {
      const rxNorm = (target.x - CX) / ARX;
      const ryNorm = (target.y - CY) / ARY;
      const edgeRatio = Math.hypot(rxNorm, ryNorm);
      const nearAllies = g.squad.filter((u) => u.id !== target.id && Math.hypot(u.x - target.x, u.y - target.y) < 72).length;

      // #8 Anara P2: Check if player dropped Black Hole ON TOP OF THE STONE BRIDGE!
      const onBridge = !!(g.bridge && Math.abs(target.x - g.bridge.x) < g.bridge.w / 2 + 24 && Math.abs(target.y - g.bridge.y) < g.bridge.h / 2 + 26);

      g.hazards.push({
        x: target.x, y: target.y, radius: deb.radius || 46, dur: deb.onBridgeDrop ? 16 : 24, maxDur: deb.onBridgeDrop ? 16 : 24,
        grace: 1.8,
        color: deb.patchColor || '#b91c1c', label: deb.patchName || '排毒区',
        kind: deb.isBlackHole ? 'black_hole' : 'mushroom_patch',
        isCollapsingStar: !!deb.isCollapsingStar
      });

      if (deb.methodSide === 'left' && target.isPlayer) {
        if (target.x > CX - 120) loseHeart('未跑到【左侧真菌驱散区】就驱散了【真菌感染】，蘑菇堵住了右侧通道！');
        else scoreGood(target.x, target.y, '左侧排菇完美，右侧腐烂通道畅通！');
      } else if (deb.onBridgeDrop && target.isPlayer) {
        if (!onBridge) loseHeart('P2 中黑洞未跑上【6点石桥】就驱散，把黑洞排在了外场大团路径！', { dmg: Math.round(g.playerMaxHp * 0.45) });
        else scoreGood(target.x, target.y, '完美上6点桥驱散黑洞！外场走位完全安全！');
      } else if (deb.anaraRetreat && target.isPlayer) {
        if (nearAllies >= 2) loseHeart('中【月光印记】未退后远离人群就驱散，把星性水放进了大团脚下！', { dmg: Math.round(g.playerMaxHp * 0.42) });
        else scoreGood(target.x, target.y, '完美退后场边驱散星性水！');
      } else if (deb.name.includes('奥术绽放') && target.isPlayer) {
        if (nearAllies > 0) loseHeart('未跑出大团就驱散【奥术绽放】，爆炸炸飞了附近队友！');
        else scoreGood(target.x, target.y, '出人群安全驱散奥术绽放！');
      } else if (edgeRatio < 0.52 && target.isPlayer && !deb.isBlackHole) {
        loseHeart(`未跑到指定外侧排毒区就驱散了【${deb.name}】，把【${deb.patchName}】排在了大团中间！`);
      } else {
        scoreGood(target.x, target.y, `完美排毒 (${deb.patchName})!`);
      }
      return;
    }
    if (deb.isFear) target.fearTimer = 0;
    scoreGood(target.x, target.y, `秒驱 ${deb.name}!`);
  }

  function handleCanvasClick(mx, my) {
    if (!g || g.paused || g.ended) return;
    const p = g.squad[0];
    if (p.stunTimer > 0 || p.fearTimer > 0) return;

    // Click White Bear (#9 Minderel P1, bound in black branches at upper-north) -> instant extra heal boost!
    if (g.whiteBear && g.whiteBear.active && Math.hypot(g.whiteBear.x - mx, g.whiteBear.y - my) < 68) {
      if (p.spec === 'melee' && Math.hypot(p.x - g.whiteBear.x, p.y - g.whiteBear.y) > 135) {
        g.focusedTargetId = 'whiteBear';
        addFloat(p.x, p.y - 16, '⚔️ 靠近白熊才能近身帮奶!', '#fb7185', 14);
        return;
      }
      g.whiteBear.hp = Math.min(100, g.whiteBear.hp + 5);
      g.beams.push({ fromX: p.x, fromY: p.y, toX: g.whiteBear.x, toY: g.whiteBear.y, color: '#2ee59d', life: 0.25 });
      addFloat(g.whiteBear.x, g.whiteBear.y, '+5% 奶白熊!', '#2ee59d', 16);
      sfx(620, 0.1, 'sine', 0.055, 860);
      if (g.whiteBear.hp >= 100) unlockMinderelP2();
      return;
    }

    // Click an Add -> set target focus + stun if soul_mirror/claw_druid!
    for (const ad of g.adds) {
      if (ad.hiddenInFog) continue;
      if (Math.hypot(ad.x - mx, ad.y - my) < 38) {
        g.focusedTargetId = ad.id;
        const farMelee = p.spec === 'melee' && Math.hypot(ad.x - p.x, ad.y - p.y) > getPlayerMeleeReach({ kind: 'add', ent: ad });
        if (ad.type === 'soul_mirror' || ad.type === 'claw_druid') {
          ad.stunTimer = Math.max(ad.stunTimer || 0, 2.0);
          addFloat(ad.x, ad.y, farMelee ? '💫 控制锁定 · 靠近近身!' : '💫 昏迷控制 + 集火!', '#38bdf8', 15);
        } else {
          addFloat(ad.x, ad.y, farMelee ? '🎯 锁定目标 · 需近身攻击!' : (p.spec === 'melee' ? '⚔️ 近身集火!' : '🎯 泡泡集火!'), '#ffdf33', 14);
        }
        fireAutoBubble(p);
        return;
      }
    }

    // Click a specific multi-boss target (#7 Stormwraith / #11 Council / #3 Battalion Cycle 2) to focus!
    if (g.partner && g.partner.visible && g.partner.hp > 0 && Math.hypot(g.partner.x - mx, g.partner.y - my) < 52) {
      g.focusedTargetId = 'partner';
      const farMelee = p.spec === 'melee' && Math.hypot(g.partner.x - p.x, g.partner.y - p.y) > 112;
      addFloat(g.partner.x, g.partner.y, farMelee ? '🎯 锁定风暴怨灵 · 靠近近身!' : '🎯 集火风暴怨灵!', '#38bdf8', 14);
      fireAutoBubble(p);
      return;
    }
    if (g.cfg.hasCouncilFour) {
      for (const cn of g.councilNodes) {
        if (cn.hp > 0 && Math.hypot(cn.x - mx, cn.y - my) < 48) {
          g.focusedTargetId = `council_${cn.key}`;
          const farMelee = p.spec === 'melee' && Math.hypot(cn.x - p.x, cn.y - p.y) > 112;
          addFloat(cn.x, cn.y, farMelee ? `🎯 锁定 ${cn.shortName} · 靠近近身!` : `🎯 集火 ${cn.shortName}!`, '#ffdf33', 14);
          fireAutoBubble(p);
          return;
        }
      }
    }
    if (g.battalionTrio.length === 3) {
      for (const tb of g.battalionTrio) {
        if (Math.hypot(tb.x - mx, tb.y - my) < 52) {
          if (tb.state === 'inactive' || tb.state === 'dead') {
            addFloat(tb.x, tb.y, tb.state === 'dead' ? `☠️ ${tb.name} 已阵亡` : `💤 ${tb.name} 休眠中无法攻击!`, '#94a3b8', 14);
            return;
          }
          g.focusedTargetId = `trio_${tb.idx}`;
          const farMelee = p.spec === 'melee' && Math.hypot(tb.x - p.x, tb.y - p.y) > 112;
          addFloat(tb.x, tb.y, farMelee ? `🎯 锁定 ${tb.name} · 靠近近身!` : `🎯 集火 ${tb.name}!`, '#ffdf33', 14);
          fireAutoBubble(p);
          return;
        }
      }
    }

    // Click debuffed squad member to dispel
    if (g.cfg.hasDispel) {
      for (const u of g.squad) {
        if (u.debuffs.some((d) => d.dispellable) && Math.hypot(u.x - mx, u.y - my) < 36) {
          doDispel(u);
          return;
        }
      }
    }
  }

  function spawnGharalisAcidSpit(radius = 46, delay = 1.9, poolDur = 22) {
    if (!g || g.ghostBoss) return;
    const boss = g.boss;
    const p = g.squad[0];
    // Crocodile's current head/snout position: drops AT current head/flank so Tanks pull clockwise forward into CLEAN ground!
    const hx = boss.x + Math.cos(boss.facing) * 42;
    const hy = boss.y + Math.sin(boss.facing) * 30;
    const backA = boss.facing + Math.PI;
    const spots = [
      // 1. Directly at Crocodile's current head spot (Tank immediately pulls forward-clockwise out of it!)
      { x: hx, y: hy },
      // 2. Slightly trailing behind/beside the Crocodile's flank (left behind as Tank pulls clockwise!)
      { x: boss.x + Math.cos(backA - 0.55) * 62, y: boss.y + Math.sin(backA - 0.55) * 42 },
      // 3. One glob lobbed near player (inner platform)
      { x: p.x + (Math.random() - 0.5) * 30, y: p.y + (Math.random() - 0.5) * 22 }
    ];
    for (const sp of spots) {
      const pt = { x: sp.x, y: sp.y };
      clampToEllipse(pt, 325, 172);
      g.vfx3d.push({ fromX: hx, fromY: hy, toX: pt.x, toY: pt.y, kind: 'boss_bolt', color: '#c026d3', life: 0.52, maxLife: 0.52 });
      g.hazards.push({ x: pt.x, y: pt.y, radius, dur: delay, maxDur: delay, color: '#c026d3', label: '腐烂唾液', kind: 'acid_telegraph', poolDur });
    }
    const tLead = boss.tankSwapped ? g.squad[2] : g.squad[1];
    if (tLead) say(tLead, '鱼头出紫圈！我立刻顺时针拉离紫酸池，近战紧跟！', 3.2);
  }

  function spawnGharalisGhost() {
    if (!g || g.ghostBoss || g.ghostFleeing) return;
    const boss = g.boss;
    boss.hp = 0;
    boss.cast = null;
    boss.subSprite = null; // STRICTLY keep 3D Crocodile model on g.boss!
    const winSec = 9.5;
    g.ghostBoss = {
      name: '卡斯里斯幽灵',
      x: boss.x * 0.7 + CX * 0.3,
      y: boss.y * 0.7 + CY * 0.3,
      hp: g.gharalisGhostHp,
      maxHp: g.gharalisGhostMaxHp,
      windowTimer: winSec,
      maxWindow: winSec,
      hitFlash: 0
    };
    g.phaseIdx = 2;
    renderFlowStepper();
    g.phaseLabel = `P2 第${g.gharalisCycle}轮 · 卡斯里斯幽灵爆发(压至40%!)`;
    triggerPhaseTransition(
      2,
      `👻 第 ${g.gharalisCycle} 轮 · 卡斯里斯幽灵现身!`,
      `限时 ${winSec.toFixed(0)}s 压至 40% 血飞走！未压到将回体复活鳄鱼重打！`,
      '#a855f7',
      'transform'
    );
    say(g.squad[1], `鳄鱼倒地！卡斯里斯现身 ${winSec.toFixed(0)} 秒，全力泡泡压至 40% 血！`, 4.4);
    VOICE.cue('burn_ghost', true);
  }

  function resurrectGharalisCroc() {
    if (!g || !g.ghostBoss) return;
    const boss = g.boss;
    g.gharalisGhostHp = g.ghostBoss.hp;
    const remPct = Math.round((g.gharalisGhostHp / g.gharalisGhostMaxHp) * 100);
    g.ghostBoss = null;
    g.gharalisCycle = (g.gharalisCycle || 1) + 1;
    g.gharalisUnstable = (g.gharalisUnstable || 0) + 1;
    boss.subSprite = null; // GUARANTEE 3D Crocodile model EVERY round!
    boss.hp = boss.maxHp;
    boss.cast = null;
    g.gharalisMechCd = 3.2;
    g.gharalisBoilCd = 6.5;
    g.phaseIdx = 0;
    renderFlowStepper();
    g.phaseLabel = `P1 第${g.gharalisCycle}轮 · 鳄鱼复活(+${g.gharalisUnstable * 20}%易伤)`;
    triggerPhaseTransition(
      1,
      `🐊 幽灵回体！加拉里斯第 ${g.gharalisCycle} 次复活!`,
      `幽灵还剩 ${remPct}%（未到 40%）！重打鳄鱼（不稳定附身 +${g.gharalisUnstable * 20}% 易伤），再逼出幽灵！`,
      '#38bdf8',
      'transform'
    );
    say(g.squad[1], `幽灵回体了(剩${remPct}%)！鳄鱼满血复活带易伤，继续顺时针拉鱼头重打！`, 4.6);
  }

  // #8 Anara Chillwind Outer-Ring Clockwise Step-by-Step Stops (Bridge is at 6 o'clock!):
  // P1 (0->1->2): Right outer rim stepping clockwise DOWN toward the 6 o'clock stone bridge (1:30 -> 3:00 -> 4:30 right beside bridge!)
  // P2 (3->4->5): Left outer rim stepping clockwise UP (7:30 -> 9:00 -> 10:30, avoiding right-side P1 Star Waters) while Black Holes drop ON 6 o'clock BRIDGE!
  function getAnaraStops() {
    return [
      { bx: CX + 250, by: CY - 165, rx: CX + 198, ry: CY - 128, retX: CX + 315, retY: CY - 185 },
      { bx: CX + 375, by: CY + 5,   rx: CX + 312, ry: CY + 4,   retX: CX + 435, retY: CY - 75  },
      { bx: CX + 225, by: CY + 165, rx: CX + 175, ry: CY + 132, retX: CX + 355, retY: CY + 125 },
      { bx: CX - 225, by: CY + 165, rx: CX - 175, ry: CY + 132, retX: CX,       retY: CY + 218 },
      { bx: CX - 375, by: CY - 5,   rx: CX - 312, ry: CY - 4,   retX: CX,       retY: CY + 218 },
      { bx: CX - 250, by: CY - 165, rx: CX - 198, ry: CY - 128, retX: CX,       retY: CY + 218 }
    ];
  }

  // #6 Kathris Clockwise Raid Anchor Angles (Follows sectors clockwise with ZERO backtracking!):
  // Stage 0 (pre-6点): 4:30 SE -> Stage 1 (past 6点): 6:45 -> Stage 2 (past 7:30): 8:30 -> Stage 3 (past 9点): 10:30 NW finish!
  function getKathrisClockwiseAngle(stageIdx) {
    const angles = [Math.PI * 0.22, Math.PI * 0.59, Math.PI * 0.85, Math.PI * 1.15];
    return angles[Math.max(0, Math.min(angles.length - 1, stageIdx || 0))];
  }

  // #6 Kathris 3 Non-Overlapping Pie-Slice Sectors radiating from Boss on the enlarged Crypt floor:
  // Sector 1 (6点·5魂) -> Sector 2 (7点半·8魂) -> Sector 3 (9点·10魂)!
  // Inside each sector, players stagger NEAR / MID / FAR (离BOSS有近有远) and rotate clockwise continuously!
  function getKathrisWaves() {
    const ox = CX, oy = CY - 95;
    const makeSectorSlots = (aStart, aEnd) => {
      const pt = (r, frac) => {
        const a = aStart + (aEnd - aStart) * frac;
        const p = { x: Math.round(ox + Math.cos(a) * r), y: Math.round(oy + Math.sin(a) * r) };
        clampToEllipse(p, ARX + 40, ARY + 18);
        return p;
      };
      // Interleaved NEAR (142px) / MID (212px) / FAR (282px) honeycomb so 5-, 8-, and 10-soul waves ALL span near-to-far cleanly!
      return [
        pt(212, 0.50), // 0: Mid-Center (player guide reference)
        pt(142, 0.20), // 1: Near-Left (melee1)
        pt(142, 0.80), // 2: Near-Right (melee2)
        pt(282, 0.35), // 3: Far-MidLeft (ranged1)
        pt(282, 0.65), // 4: Far-MidRight (ranged2)
        pt(212, 0.10), // 5: Mid-Left (melee3)
        pt(282, 0.06), // 6: Far-Left (ranged3)
        pt(212, 0.90), // 7: Mid-Right (heal2)
        pt(282, 0.94), // 8: Far-Right (heal1)
        pt(330, 0.50)  // 9: Outer-Center (offtank)
      ];
    };
    const mkWave = (idx, label, short, aStart, aEnd) => {
      const aMid = (aStart + aEnd) * 0.5;
      const center = { x: Math.round(ox + Math.cos(aMid) * 218), y: Math.round(oy + Math.sin(aMid) * 218) };
      clampToEllipse(center, ARX + 10, ARY - 12);
      return {
        idx, label, short, ox, oy, aStart, aEnd, rMin: 104, rMax: 342,
        cx: center.x, cy: center.y,
        slots: makeSectorSlots(aStart, aEnd)
      };
    };
    return [
      mkWave(0, '6点扇形', '5魂', Math.PI * 0.35, Math.PI * 0.55),
      mkWave(1, '7点半扇形', '8魂', Math.PI * 0.61, Math.PI * 0.81),
      mkWave(2, '9点扇形', '10魂', Math.PI * 0.87, Math.PI * 1.07)
    ];
  }

  function isInKathrisSector(x, y, wave) {
    const dx = x - wave.ox, dy = y - wave.oy;
    const dist = Math.hypot(dx, dy);
    if (dist < wave.rMin - 16 || dist > wave.rMax + 34) return false;
    let a = Math.atan2(dy, dx);
    if (a < 0) a += Math.PI * 2;
    return a >= wave.aStart - 0.11 && a <= wave.aEnd + 0.11;
  }

  // --- Execute Scripted Boss Events ---
  const RANDOM_TARGET_POOL = ['player', 'heal1', 'heal2', 'melee1', 'melee2', 'melee3', 'ranged1', 'ranged2', 'ranged3'];
  function pickRandomTargets(n) {
    const pool = RANDOM_TARGET_POOL.slice();
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    return pool.slice(0, Math.max(0, Math.min(n, pool.length)));
  }

  function runScriptEvent(ev) {
    const prevPhase = g.phaseIdx;
    if (ev.phase !== undefined) { g.phaseIdx = ev.phase; renderFlowStepper(); }
    if (ev.label) g.phaseLabel = ev.label;
    if (ev.phase !== undefined && ev.phase !== prevPhase) {
      const stepTitle = ev.label || g.cfg.flowSteps[ev.phase] || `第 ${ev.phase + 1} 阶段`;
      triggerPhaseTransition(ev.phase + 1, stepTitle, ev.warn || `${g.cfg.cnName} 进入新阶段！`, getBossThemeColor(g.cfg.id, ev.mode || ev.form || ev.active || g.boss.subSprite), 'phase');
    }
    if (ev.warn) showBanner(ev.warn, 3.6);
    maybeTip(ev.type);

    const [p, mt, ot, h1, h2, m1, m2, m3, r1, r2, r3] = g.squad;
    const t3 = g.squad.find((u) => u.id === 'tank3') || null;
    const healer = h1, dps1 = m1, dps2 = r1;
    const boss = g.boss;
    const byKey = {
      player: p, tank: mt, offtank: ot,
      heal1: h1, heal2: h2, healer: h1,
      melee1: m1, melee2: m2, melee3: m3, dps1: m1, ally: m2,
      ranged1: r1, ranged2: r2, ranged3: r3 || r2, dps2: r1
    };
    const resolve = (list) => {
      let arr = list || ['player'];
      if (randomTargets && ['dispel_debuff', 'edge_dispel', 'spread_bomb'].includes(ev.type)) {
        const wanted = arr.slice();
        arr = pickRandomTargets(wanted.length);
        // 训练价值：原来点名玩家的机制，随机模式下 80% 仍然会点到玩家
        if (wanted.includes('player') && Math.random() < 0.8 && !arr.includes('player')) arr[0] = 'player';
      }
      return arr.map((k) => byKey[k] || m1);
    };

    if (ev.type === 'dispel_debuff') {
      for (const u of resolve(ev.targets)) {
        u.debuffs.push({ name: ev.name, icon: ev.icon, dur: ev.dur, maxDur: ev.dur, kind: 'dispel', dispellable: true, isFear: !!ev.isFear, advice: ev.advice });
        if (ev.isFear) u.fearTimer = ev.dur;
      }
      say(healer, `快按 [E] 秒驱 ${ev.name}!`, 3.0);
      VOICE.cue('dispel', true);
    } else if (ev.type === 'edge_dispel') {
      for (const u of resolve(ev.targets)) {
        u.debuffs.push({
          name: ev.name, icon: ev.icon, dur: ev.dur, maxDur: ev.dur,
          kind: 'edge_dispel', dispellable: true, radius: ev.radius,
          isBlackHole: !!ev.isBlackHole, isCollapsingStar: !!ev.isCollapsingStar,
          onBridgeDrop: !!ev.onBridgeDrop, anaraRetreat: !!ev.anaraRetreat,
          methodSide: ev.methodSide || null,
          patchName: ev.patchName, patchColor: ev.patchColor, advice: ev.advice
        });
      }
      if (ev.onBridgeDrop) {
        say(healer, '注意是【上桥】！中黑洞的 3 个人全部跑上 6 点石桥再按 [E] 驱散!', 4.4);
        VOICE.cue('go_bridge', true);
      } else if (ev.anaraRetreat) {
        say(healer, '中【月光印记】立刻往大团后方场边退，离人群远点再按 [E] 驱散留星水!', 4.2);
        VOICE.cue('drop_pool', true);
      } else {
        say(healer, ev.methodSide === 'left' ? '中真菌先往左侧跑再按 [E] 驱散!' : '先跑到安全排毒区再按 [E] 驱散!', 3.8);
        VOICE.cue('drop_pool', true);
      }
    } else if (ev.type === 'spread_bomb') {
      for (const u of resolve(ev.targets)) {
        u.debuffs.push({ name: ev.name, icon: ev.icon, dur: ev.dur, maxDur: ev.dur, kind: 'spread_bomb', radius: ev.radius, visualRadius: ev.visualRadius || ev.radius, advice: ev.advice });
      }
      say(dps1, '中点名立刻跑向 1/2 号点出人群!', 3.2);
      VOICE.cue('spread', true);
    } else if (ev.type === 'frontal_cone') {
      VOICE.cue('dodge_front', true);
      const aimAt = g.cfg.id === 'stillwind' ? p : mt;
      boss.facing = Math.atan2(aimAt.y - boss.y, aimAt.x - boss.x);
      boss.cast = {
        name: ev.name, elapsed: 0, dur: ev.cast, interruptible: false,
        cone: { radius: ev.radius, angle: ev.angle, color: ev.color },
        onFinish: () => {
          g.shake = 7;
          g.vfx3d.push({ kind: 'cone_burst', x: boss.x, y: boss.y, facing: boss.facing, radius: ev.radius, angle: ev.angle, color: ev.color || '#ef4444', life: 0.65, maxLife: 0.65 });
          const dx = p.x - boss.x, dy = p.y - boss.y;
          if (Math.hypot(dx, dy) <= ev.radius) {
            let diff = Math.abs(Math.atan2(dy, dx) - boss.facing);
            if (diff > Math.PI) diff = Math.PI * 2 - diff;
            if (diff <= ev.angle / 2) loseHeart(`站在 Boss 头前吃了【${ev.name}】！`);
            else scoreGood(p.x, p.y, `躲避 ${ev.name}!`);
          }
          if (ev.swapHint) {
            boss.tankSwapped = !boss.tankSwapped;
            say(ot, '我已帮主坦换嘲接怪！', 3.0);
          }
        }
      };
    } else if (ev.type === 'spawn_adds') {
      for (let i = 0; i < ev.count; i++) {
        const a = (i / ev.count) * Math.PI * 2 + 0.4;
        let ax = CX + Math.cos(a) * (ev.farSpawn ? ARX * 0.88 : 220);
        let ay = CY + Math.sin(a) * (ev.farSpawn ? ARY * 0.85 : 155);
        if (ev.spawnPos === 'sw') { ax = CX - 290 + i * 32; ay = CY + 150 + (i % 2) * 18; }
        else if (ev.spawnPos === 'se') { ax = CX + 135 + i * 32; ay = CY + 160; }
        else if (ev.spawnPos === 'e') { ax = CX + 360; ay = CY + 20 + i * 36; }
        g.adds.push({
          id: `ad_${Date.now()}_${i}`, type: ev.addType, name: ev.addName,
          x: ax, y: ay,
          hp: ev.hp * 220, maxHp: ev.hp * 220, color: ev.color,
          gate: !!ev.gate, doNotKill: !!ev.doNotKill, dropCleansePool: !!ev.dropCleansePool,
          healBossNear: !!ev.healBossNear, hitFlash: 0, stunTimer: 0
        });
      }
      if (ev.doNotKill) say(ot, `我用减速控住【${ev.addName}】！大家别打树人，专注无盾 Boss!`, 4.0);
      else if (ev.addType === 'treant' || ev.addType === 'archer' || ev.addType === 'dryad') say(ot, `我接住${ev.addName}拉到 Boss 旁顺劈!`, 3.6);
      else if (ev.addType === 'silken_tomb') say(dps1, '全员集合，泡泡集中打破丝质坟墓!', 3.5);
      VOICE.cue('switch_adds', false);
    } else if (ev.type === 'spawn_mist_horror') {
      VOICE.cue('switch_adds', true);
      // #4 Old Gloomlurker: All 3 waves of Mistforgotten Horrors spawn NEAR BOSS (~135px away) clearly visible;
      // 3T (Scout Tank) immediately grabs them and pulls them AWAY from Boss (~285px out) to stop green AOE healing!
      const bossTank = (boss.tankSwapped && (g.squad.find((u) => u.id === 'tank3'))) ? (g.squad.find((u) => u.id === 'tank3')) : mt;
      const scoutTank = (boss.tankSwapped && (g.squad.find((u) => u.id === 'tank3'))) ? mt : ((g.squad.find((u) => u.id === 'tank3')) || mt);
      const awayA = Math.atan2(CY - boss.y, CX - boss.x);
      const wNum = ev.waveNum || 1;
      for (let i = 0; i < ev.count; i++) {
        // Spawn right near Boss on alternating flanks so 3T visibly grabs & pulls them away!
        const sideSign = ((wNum + i) % 2 === 0) ? 1 : -1;
        const spawnA = awayA + sideSign * (0.45 + i * 0.35);
        const pt = {
          x: boss.x + Math.cos(spawnA) * (135 + i * 26),
          y: boss.y + Math.sin(spawnA) * (95 + i * 20)
        };
        clampToEllipse(pt, ARX - 45, ARY - 35);
        // Safe pull-away target strictly ~285px away from Boss (towards center-opposite clear ground)
        const pullA = awayA + sideSign * (0.28 + i * 0.22);
        const pullPt = {
          x: boss.x + Math.cos(pullA) * 295,
          y: boss.y + Math.sin(pullA) * 185
        };
        clampToEllipse(pullPt, ARX - 50, ARY - 38);
        g.adds.push({
          id: `mh_${Date.now()}_${wNum}_${i}`, type: 'mist_horror',
          name: `第${wNum}轮·遗忘迷雾恐魔`,
          x: pt.x, y: pt.y, hp: (ev.hp || 9) * 280, maxHp: (ev.hp || 9) * 280, color: '#4ade80',
          gate: true, healBossNear: true, hiddenInFog: false,
          tauntedBy: null,
          pullAwayX: pullPt.x, pullAwayY: pullPt.y, healBossCd: 1.4, agonyCd: 2.2,
          hitFlash: 0, stunTimer: 0, markerName: 'Boss旁(3T拉开!)'
        });
        g.vfx3d.push({ kind: 'shockwave', x: pt.x, y: pt.y, radius: 78, color: '#a855f7', life: 0.65, maxLife: 0.65 });
      }
      say(bossTank, `第 ${wNum} 轮恐魔刷在 Boss 附近了！3T 快拉离 >30 码防【复生迷雾】给恐魔回血！`, 4.2);
      say(scoutTank, `🛡️ 第 ${wNum} 轮恐魔我已拉开 >30 码，它正在引导全团【扭曲痛楚】，DPS 速杀！`, 4.2);
    } else if (ev.type === 'putrefaction_move') {
      // Method #2 Ancient of Decay: push steadily RIGHT along clean Putrefaction Route!
      g.putrefactionTimer = ev.dur;
      g.putrefactionDropTick = 0.85;
      boss.decaySide = boss.decaySide === 'right' ? 'center' : 'right';
      const shiftX = boss.decaySide === 'right' ? CX + 225 : CX + 55;
      g.putrefactionTarget = { x: shiftX, y: CY + 20 };
      boss.tx = shiftX;
      boss.ty = CY - 95;
      say(mt, '7秒腐烂！全团抱紧沿右侧白箭头小步推进，勿踩左侧蘑菇!', 4.4);
      VOICE.cue('move_together', true);
    } else if (ev.type === 'battalion_wake') {
      // Next Boss unlocks slightly BEFORE current Boss reaches 40% (Cycle 1) or 0% (Cycle 2): free Tank immediately taunts & holds it!
      boss.battalionWakeIdx = ev.wake;
      if (g.battalionTrio.length === 3 && g.battalionTrio[ev.wake]) {
        const w = g.battalionTrio[ev.wake];
        w.state = 'waking';
        w.tx = w.fightX;
        w.ty = w.fightY;
        const { wakeTank } = getBattalionTanks(boss.battalionActive, boss.battalionCycle);
        if (wakeTank) {
          g.beams.push({ fromX: wakeTank.x, fromY: wakeTank.y, toX: w.x, toY: w.y, color: '#38bdf8', life: 0.7 });
          addFloat(w.x, w.y - 24, `🛡️ ${wakeTank.name} 提前嘲讽接稳!`, '#38bdf8', 15);
          say(wakeTank, `【${w.name}】提前解锁，我已嘲讽拉住，你们打完当前这个!`, 4.0);
        }
      }
    } else if (ev.type === 'battalion_stage') {
      // Exact 2-Cycle Time-Lost Battalion Sequential Overlap Rotation:
      // Cycle 1: Vaelorian(100->40%) -> Bassatus(100->40%) -> Astrea(100->40%)
      // Cycle 2: Astrea sleeps at 40% (unattackable!) -> Vaelorian(40->0%) -> Bassatus(40->0%) -> Astrea(40->0%)
      boss.battalionActive = ev.active;
      boss.battalionCycle = ev.cycle || 1;
      boss.battalionWakeIdx = -1;
      boss.subSprite = ev.active;
      boss.shielded = false;
      g.shieldGate = null;
      g.focusedTargetId = null;
      boss.battalionStageStartT = g.flowTime;
      boss.battalionStageEndT = ev.stageEnd || g.cfg.duration;
      boss.battalionStageStartPct = boss.battalionCycle === 2 ? 0.40 : 1.0;
      boss.battalionStageEndPct = boss.battalionCycle === 2 ? 0.0 : 0.40;
      if (g.battalionTrio.length === 3) {
        g.battalionTrio.forEach((b, idx) => {
          if (idx === ev.active) {
            b.state = 'active';
            b.tx = b.fightX;
            b.ty = b.fightY;
            if (boss.battalionCycle === 2) b.hp = Math.min(b.hp, Math.round(b.maxHp * 0.40));
            boss.x = b.x; boss.y = b.y;
            boss.tx = b.fightX; boss.ty = b.fightY;
          } else if (boss.battalionCycle === 1) {
            b.state = 'inactive';
            b.tx = b.homeX; b.ty = b.homeY;
            if (idx < ev.active) b.hp = Math.min(b.hp, Math.round(b.maxHp * 0.40));
          } else {
            if (idx < ev.active) {
              b.state = 'dead';
              b.hp = 0;
              b.tx = b.homeX; b.ty = b.homeY;
            } else {
              b.state = 'inactive';
              b.tx = b.homeX; b.ty = b.homeY;
              b.hp = Math.min(b.hp, Math.round(b.maxHp * 0.40));
            }
          }
          b.hpPct = Math.round((b.hp / b.maxHp) * 100);
        });
      }
      const { bossTank } = getBattalionTanks(ev.active, boss.battalionCycle);
      const bNames = ['瓦洛里安 (恶魔猎手)', '巴萨图斯 (山岭巨人)', '阿斯特蕾亚 (仙女龙)'];
      triggerPhaseTransition(
        boss.battalionCycle,
        `第 ${boss.battalionCycle} 轮 · ${bNames[ev.active] || '首领轮换'}`,
        boss.battalionCycle === 1 ? '当前首领压至 40% 进入休眠，下一位提前解锁' : '第二轮决战！逐一击杀至 0% 血量！',
        getBossThemeColor('battalion', ev.active),
        'transform'
      );
      if (boss.battalionCycle === 1) {
        if (ev.active === 1) say(bossTank, '瓦洛里安 40% 休眠无法攻击！转火我拉住的巴萨图斯!', 4.2);
        else if (ev.active === 2) say(bossTank, '巴萨图斯 40% 休眠无法攻击！转火右路阿斯特蕾亚!', 4.2);
      } else {
        if (ev.active === 0) say(bossTank, '蝴蝶 40% 休眠不可攻击！第二轮先打恶魔猎手，石头人还睡着!', 4.4);
        else if (ev.active === 1) say(bossTank, '瓦洛里安阵亡！转火我接好的巴萨图斯!', 4.2);
        else if (ev.active === 2) say(bossTank, '巴萨图斯阵亡！最后全力击杀阿斯特蕾亚通关!', 4.2);
      }
    } else if (ev.type === 'vaelorian_meta') {
      boss.subSprite = 'demon';
      triggerPhaseTransition(1, '瓦洛里安 · 恶魔变形!', '全团立刻分散 10 码躲避混沌轰炸！', '#4ade80', 'transform');
      for (const u of [p, m1, m2, r1, r2, h1]) {
        g.hazards.push({ x: u.x, y: u.y, radius: ev.radius, dur: 1.9, maxDur: 1.9, color: '#4ade80', label: '混沌攻击(10码)', kind: 'telegraph' });
      }
      say(r1, '瓦洛里安恶魔变形！全团立刻分散 10 码！', 3.8);
      VOICE.cue('spread', true);
      setTimeout(() => {
        if (g && !g.ended && g.cfg.id === 'battalion' && g.boss.battalionActive === 0 && g.boss.battalionCycle === 1) {
          g.boss.subSprite = 0;
          g.swapWindow = { name: '变形结束清仇恨', dur: 3.4 };
          say(mt, '变形结束清仇恨！立刻按 [Q] 嘲讽接稳瓦洛里安!', 3.6);
        }
      }, ev.dur * 1000);
    } else if (ev.type === 'fel_trail') {
      g.felTrailTimer = ev.dur;
      g.felTrailTick = 0.7;
      // Method 03_tlb_p1.jpg: Tank 1 kites Vaelorian upper-left along arrow!
      boss.tx = CX - 145; boss.ty = CY - 90;
      say(mt, '我沿白箭头往左上风筝排【邪能绿火】，近战躲开火道!', 4.0);
    } else if (ev.type === 'ground_circles') {
      const gcUnits = randomTargets
        ? pickRandomTargets(ev.count).map((k) => byKey[k])
        : [p, m1, m3, r1, r2, r3, h1, h2].slice(0, ev.count);
      for (const u of gcUnits) {
        g.hazards.push({ x: u.x, y: u.y, radius: ev.radius, dur: ev.delay, maxDur: ev.delay, color: ev.color, label: ev.name, kind: 'telegraph', isArrowRain: !!ev.isArrowRain });
      }
      VOICE.cue('dodge', true);
    } else if (ev.type === 'boulder_line') {
      VOICE.cue('dodge', true);
      const ang = Math.atan2(p.y - boss.y, p.x - boss.x);
      boss.cast = {
        name: ev.name, elapsed: 0, dur: ev.cast, interruptible: false,
        line: { angle: ang, width: ev.width },
        onFinish: () => {
          g.shake = 10;
          const vx = Math.cos(ang), vy = Math.sin(ang);
          const rx = p.x - boss.x, ry = p.y - boss.y;
          if (rx * vx + ry * vy > 0 && Math.abs(rx * (-vy) + ry * vx) < ev.width / 2 + 12) {
            loseHeart('被巴萨图斯直线【投掷巨石】正面撞飞！');
          } else scoreGood(p.x, p.y, '横向完美躲避巨石!');
        }
      };
    } else if (ev.type === 'chain_dispel_bloom') {
      p.debuffs.push({ name: ev.name, icon: ev.icon, dur: ev.dur, maxDur: ev.dur, kind: 'chain_bloom', dispellable: true, hops: ev.hops, radius: ev.radius, advice: ev.advice });
      say(healer, '奥术绽放紫风！连按 [E] 驱散 3 次！', 3.5);
      VOICE.cue('dispel', true);
    } else if (ev.type === 'prismatic_shield') {
      boss.shielded = true;
      g.shieldGate = { hp: ev.shieldHp * 220, maxHp: ev.shieldHp * 220, orbTick: 0.35, waveIdx: 0 };
      say(dps2, '阿斯特蕾亚开启棱彩之盾！持续全团高频奥术脉冲+紫球，立刻集火破盾!', 4.2);
      VOICE.cue('break_shield', true);
    } else if (ev.type === 'avalanche_wave') {
      boss.cast = {
        name: ev.name || '雪崩冲击波', elapsed: 0, dur: ev.cast || 1.5, interruptible: false,
        onFinish: () => {
          g.shake = 10;
          g.vfx3d.push({ kind: 'shockwave', x: boss.x, y: boss.y, radius: 380, color: '#f59e0b', life: 0.65, maxLife: 0.65 });
          for (const u of g.squad) {
            const ka = Math.atan2(u.y - boss.y, u.x - boss.x) || 0.5;
            u.x += Math.cos(ka) * 32; u.y += Math.sin(ka) * 24;
            clampToEllipse(u, ARX - 20, ARY - 18);
          }
          if (g.playerHp > g.playerMaxHp * 0.25) {
            g.playerHp = Math.max(Math.round(g.playerMaxHp * 0.2), g.playerHp - Math.round(g.playerMaxHp * 0.12));
            g.playerHealDelay = 0.8;
            renderPlayerHp();
          }
          addFloat(p.x, p.y - 22, '🪨 雪崩冲击波击飞!', '#f59e0b', 17);
          say(healer, '全团被【雪崩冲击波】震飞！快稳血准备躲投掷巨石！', 3.4);
        }
      };
    } else if (ev.type === 'phasic_rend') {
      const rendDur = ev.dur || 4.5;
      g.swapWindow = { name: ev.name || '相位撕裂换坦', dur: rendDur };
      p.debuffs.push({ name: '相位撕裂(到期全团爆)', icon: '💥', dur: rendDur, maxDur: rendDur, kind: 'tank_swap', dispellable: false, advice: '阿斯特蕾亚叠相位撕裂，到期全团爆炸，双坦换嘲！' });
      say(mt, '阿斯特蕾亚给我叠了【相位撕裂】！副坦换嘲控层数，治疗稳血防到期全团爆炸!', 4.0);
      VOICE.cue('tank_swap', false);
      setTimeout(() => {
        if (!g || g.ended) return;
        g.shake = 9;
        g.vfx3d.push({ kind: 'shockwave', x: mt.x, y: mt.y, radius: 440, color: '#c084fc', life: 0.75, maxLife: 0.75 });
        if (g.playerHp > g.playerMaxHp * 0.28) {
          g.playerHp = Math.max(Math.round(g.playerMaxHp * 0.22), g.playerHp - Math.round(g.playerMaxHp * 0.18));
          g.playerHealDelay = 0.9;
          renderPlayerHp();
        }
        addFloat(p.x, p.y - 24, '💥 相位撕裂全团爆炸!', '#c084fc', 18);
        scoreGood(boss.x, boss.y - 16, '扛住相位撕裂全团爆发!');
      }, rendDur * 1000);
    } else if (ev.type === 'knock_swap') {
      VOICE.cue('tank_swap', false);
      boss.cast = {
        name: ev.name, elapsed: 0, dur: ev.cast, interruptible: false,
        onFinish: () => {
          g.shake = 7;
          // #4 Old Gloomlurker: Mournful Blow knocks back the CURRENT BOSS TANK ONLY (swapping between MT & T3 so OT keeps holding permanent Mist Lurker!)
          const swapPartner = (g.cfg.id === 'gloomlurker' && (g.squad.find((u) => u.id === 'tank3'))) ? (g.squad.find((u) => u.id === 'tank3')) : ot;
          const hitTank = boss.tankSwapped ? swapPartner : mt;
          const nextTank = boss.tankSwapped ? mt : swapPartner;
          const a = Math.atan2(hitTank.y - boss.y, hitTank.x - boss.x) || Math.PI / 2;
          g.beams.push({ fromX: boss.x, fromY: boss.y, toX: hitTank.x, toY: hitTank.y, color: '#ffdf33', life: 0.45 });
          const treeBlk = g.cfg.id === 'gloomlurker' && g.gloomSearch && g.gloomSearch.treeAnchor && Math.hypot(hitTank.x - g.gloomSearch.treeAnchor.x, hitTank.y - g.gloomSearch.treeAnchor.y) < 110;
          const kbDist = treeBlk ? 16 : 145;
          hitTank.x += Math.cos(a) * kbDist;
          hitTank.y += Math.sin(a) * kbDist;
          clampToEllipse(hitTank, ARX - 24, ARY - 20);
          spawnParticles(hitTank.x, hitTank.y, treeBlk ? '#34d399' : '#60a5fa', 14, 150);
          g.vfx3d.push({ kind: 'shockwave', x: hitTank.x, y: hitTank.y, radius: 72, color: treeBlk ? '#34d399' : '#7dd3fc', life: 0.5, maxLife: 0.5 });
          addFloat(hitTank.x, hitTank.y - 16, treeBlk ? '🌲 背靠大树挡住击退！立刻换嘲!' : '💥 啪！坦克被击退！立刻换嘲!', treeBlk ? '#34d399' : '#ffdf33', 16);
          boss.tankSwapped = !boss.tankSwapped;
          g.beams.push({ fromX: nextTank.x, fromY: nextTank.y, toX: boss.x, toY: boss.y, color: '#38bdf8', life: 0.55 });
          say(nextTank, treeBlk ? '背靠大树挡住击退！我秒嘲接稳树边位置！' : g.cfg.id === 'sylvestris' ? '主坦被击退了！我立刻秒嘲接稳弓箭手！' : '主坦被击退清仇恨，我已秒嘲接稳！', 3.4);
          scoreGood(boss.x, boss.y - 18, treeBlk ? '🌲 背靠大树防击退 + 双坦换嘲!' : g.cfg.id === 'sylvestris' ? '双坦完美换嘲应对打T击退!' : '双坦换嘲接稳哀伤打击!');
        }
      };
    } else if (ev.type === 'boss_aoe_ring') {
      VOICE.cue('dodge', true);
      boss.cast = {
        name: ev.name, elapsed: 0, dur: ev.cast, interruptible: false,
        ring: { x: boss.x, y: boss.y, radius: ev.radius, color: ev.color },
        onFinish: () => {
          if (Math.hypot(p.x - boss.x, p.y - boss.y) <= ev.radius) loseHeart(`未撤出【${ev.name}】范围！`);
          else scoreGood(p.x, p.y, `躲避 ${ev.name}!`);
        }
      };
    } else if (ev.type === 'acid_spit') {
      spawnGharalisAcidSpit(ev.radius || 48, ev.delay || 1.9, ev.dur || 22);
      VOICE.cue('dodge', false);
    } else if (ev.type === 'boil_water') {
      VOICE.cue('boil_stop', true);
      boss.cast = {
        name: ev.name, elapsed: 0, dur: ev.cast, interruptible: false,
        onFinish: () => { g.shake = 9; g.waterBoilTimer = ev.boilDur; say(healer, '整个水池都在沸腾！千万别下水，等变蓝再跳!', 4.2); }
      };
    } else if (ev.type === 'wash_water_debuff') {
      for (const u of resolve(ev.targets || ['player', 'melee2', 'ranged2'])) {
        u.debuffs.push({ name: ev.name, icon: ev.icon, dur: ev.dur, maxDur: ev.dur, kind: 'wash_water', dispellable: false, advice: ev.advice });
      }
      say(h2, g.waterBoilTimer > 0 ? '水正沸腾千万别下！等红水变蓝再跟我进水洗!' : '中恶毒瘴气的队友跟我进外圈湖水秒洗掉!', 3.8);
      VOICE.cue(g.waterBoilTimer > 0 ? 'boil_stop' : 'wash_water', true);
    } else if (ev.type === 'tank_swap_prompt') {
      VOICE.cue('tank_swap', false);
      g.swapWindow = { name: ev.name, dur: ev.dur };
      p.debuffs.push({ name: ev.name, icon: ev.icon, dur: ev.dur, maxDur: ev.dur, kind: 'tank_swap', dispellable: false, advice: ev.advice });
      if (ev.oppositeRingDispel) {
        mt.oppositeRingTimer = 4.2;
        say(mt, '我中月神之火！副坦接怪，我跑内环对侧去驱散!', 4.0);
      } else {
        say(ot, `主坦中 ${ev.name}！按 [Q] 配合我换嘲!`, 3.5);
      }
    } else if (ev.type === 'gharalis_p2_ghost') {
      spawnGharalisGhost();
    } else if (ev.type === 'interrupt_cast') {
      boss.cast = {
        name: ev.name, elapsed: 0, dur: ev.cast, interruptible: true,
        onFinish: () => loseHeart(`漏断了关键读条【${ev.name}】！看到蓝色读条请立刻按 [Q]！`)
      };
      say(dps1, `快按 [Q] 打断 ${ev.name}!`, 2.6);
      VOICE.cue('interrupt', true);
    } else if (ev.type === 'kathris_prewarn') {
      g.kathrisWaveIdx = ev.waveIdx || 0;
      g.kathrisPreMove = true;
      const w = getKathrisWaves()[g.kathrisWaveIdx] || getKathrisWaves()[0];
      say(m1, `⚠️ 马上出第 ${g.kathrisWaveIdx + 1} 波魂！全团提前往【${w.label}】靠拢，别把紫水放歪了！`, 3.2);
      VOICE.cue('drop_sector', true);
    } else if (ev.type === 'soul_tether') {
      VOICE.cue('drop_pool', true);
      // 3 Non-overlapping Permanent Pool Clock Waves: 6 o'clock (5) -> 7:30 o'clock (8) -> 9 o'clock (10)!
      const waveIdx = ev.waveIdx !== undefined ? ev.waveIdx : (g.kathrisWaveIdx || 0);
      g.kathrisWaveIdx = waveIdx;
      g.kathrisPreMove = false;
      const wave = getKathrisWaves()[waveIdx] || getKathrisWaves()[0];
      const ripPool = [p, m1, m2, r1, r2, m3, r3, h2, h1, ot];
      const waveCount = Math.min(ripPool.length, ev.count || 5);
      const ripList = ripPool.slice(0, waveCount);
      ripList.forEach((u, idx) => {
        u.debuffs.push({
          name: `灵魂撕裂·去${wave.label}(${waveCount}魂!)`, icon: '👻',
          dur: ev.dropDur, maxDur: ev.dropDur, kind: 'soul_rip',
          waveIdx, slotIdx: idx, spawnHp: Math.round((ev.hp || 2.5) * 160),
          advice: `时间极紧！立刻冲去【${wave.label}】紧凑微错开放魂（永久紫水不重合），放歪会大幅拖慢全团输出！`
        });
      });
      say(m1, `点名 ${waveCount} 人！立刻冲【${wave.label}】紧凑放圈不重合，时间很紧！`, 3.8);
      // Paladin Off-Tank drops Holy Wrath AoE stun on souls near THIS wave's clock sector!
      // (Stray souls dropped far away by a late player miss the AoE stun and walk straight toward Boss!)
      setTimeout(() => {
        if (g && !g.ended && g.cfg.id === 'kathris') {
          const ghosts = g.adds.filter((a) => a.type === 'soul_mirror' && Math.hypot(a.x - wave.cx, a.y - wave.cy) < 225);
          if (ghosts.length > 0) {
            const sd = ev.stunDur || 2.6;
            ghosts.forEach((gh) => { gh.stunTimer = Math.max(gh.stunTimer || 0, sd); });
            g.vfx3d.push({ kind: 'shockwave', x: wave.cx, y: wave.cy, radius: 145, color: '#ffdf33', life: 0.75, maxLife: 0.75 });
            say(g.squad[2], `⚡ 【${wave.label}】神圣愤怒群晕 ${ghosts.length} 魂(${sd.toFixed(1)}s)！全团立刻 A 掉!`, 3.4);
            addFloat(wave.cx, wave.cy - 18, `⚡ 群晕 ${ghosts.length} 魂 (${sd.toFixed(1)}s) · 第一时间A光!`, '#ffdf33', 17);
          }
          g.kathrisWaveIdx = Math.min(3, waveIdx + 1);
        }
      }, (ev.dropDur + 0.65) * 1000);
    } else if (ev.type === 'sylv_phase') {
      if (ev.mode === 'p1') {
        boss.shielded = false;
        boss.tx = CX; boss.ty = CY - 145;
        g.partner.visible = false;
        g.partner.inSky = true;
        g.partner.mounted = false;
        g.partner.mountAnim = 0;
        g.partner.diveY = 7.4;
        g.partner.hp = boss.hp;
      } else if (ev.mode === 'p2') {
        boss.shielded = true;
        boss.tx = CX - 165; boss.ty = CY - 145;
        g.partner.visible = true; g.partner.shielded = false;
        g.partner.inSky = false; g.partner.mounted = false; g.partner.mountAnim = 0;
        g.partner.diveY = 7.4; // Smooth dramatic swoop down from the sky!
        g.partner.hp = boss.hp;
        g.partner.x = g.partner.tx = CX + 155; g.partner.y = g.partner.ty = CY - 135;
        g.vfx3d.push({ kind: 'shockwave', x: CX + 155, y: CY - 135, radius: 165, color: '#38bdf8', life: 0.85, maxLife: 0.85 });
        triggerPhaseTransition(2, '🦅 P2 80% · 女猎手 100% 减伤 · 角鹰兽落地!', '弓箭手 100% 减伤无敌，全团转火打鸟（共享血量）！躲扑人、秒解 6-7 人诅咒！', '#38bdf8', 'transform');
        say(ot, 'P2 80%！弓箭手100%减伤了，鸟从天上落下来了，全团转火打鸟，驱散 6-7 人诅咒！', 4.5);
      } else {
        // P3: Sylvestris MOUNTS Stormwraith (人骑上角鹰兽合体决战!)
        boss.shielded = false;
        g.partner.visible = true; g.partner.shielded = false; g.partner.inSky = false; g.partner.diveY = 0;
        g.partner.mounted = true;
        g.partner.mountAnim = 0.75;
        g.partner.mountFromX = boss.x;
        g.partner.mountFromY = boss.y;
        g.partner.hp = boss.hp;
        boss.tx = CX; boss.ty = CY - 135;
        g.partner.tx = CX; g.partner.ty = CY - 135;
        g.vfx3d.push({ kind: 'phase_pillar', x: CX, y: CY - 135, color: '#38bdf8', life: 1.15, maxLife: 1.15 });
        triggerPhaseTransition(3, '🦅 P3 60% · 女猎手骑上角鹰兽合体决战!', '女猎手跃上坐骑并解除减伤！骑乘扑人+群体诅咒+箭雨+打T击退技能合二为一，全力压至 0%！', '#60a5fa', 'danger');
        say(mt, 'P3 60%！女猎手骑上角鹰兽了，技能合二为一！我跟副坦 12 点轮流换嘲抗击退！', 4.6);
        say(ot, '全团小心骑乘扑人+箭雨+6人诅咒，奶妈稳住扑人血量！', 4.2);
      }
    } else if (ev.type === 'bird_leap' && g.partner) {
      VOICE.cue('dodge', true);
      const leapTgt = ev.randomAlly ? (g.squad[8] || g.squad[9] || p) : p;
      const tx = leapTgt.x, ty = leapTgt.y;
      g.hazards.push({ x: tx, y: ty, radius: ev.radius, dur: ev.cast, maxDur: ev.cast, color: '#38bdf8', label: g.partner.mounted ? '骑乘扑人(躲开!)' : '角鹰兽扑人(躲开!)', kind: 'telegraph', isBirdLeap: true });
      setTimeout(() => {
        if (g && g.partner) {
          g.beams.push({ fromX: g.partner.x, fromY: g.partner.y, toX: tx, toY: ty, color: '#7dd3fc', life: 0.45 });
          g.partner.x = tx; g.partner.y = ty;
          if (g.partner.mounted) {
            g.boss.x = tx; g.boss.y = ty;
            g.boss.tx = CX; g.boss.ty = CY - 135;
          }
          g.vfx3d.push({ kind: 'shockwave', x: tx, y: ty, radius: ev.radius || 74, color: '#38bdf8', life: 0.55, maxLife: 0.55 });
          for (const hl of [g.squad[3], g.squad[4]]) {
            if (hl && leapTgt) g.vfx3d.push({ kind: 'heal_beam', fromX: hl.x, fromY: hl.y, toX: leapTgt.x, toY: leapTgt.y, color: '#34d399', life: 0.75, maxLife: 0.75 });
          }
          addFloat(leapTgt.x, leapTgt.y - 26, g.partner.mounted ? '💚 骑乘扑人！奶妈猛刷血!' : '💚 扑人！奶妈猛刷血!', '#34d399', 15);
          // Tank smoothly repositions Stormwraith (and mounted Sylvestris in P3!) back to North anchor after Leap!
          g.partner.tx = g.partner.mounted ? CX : (CX + 165);
          g.partner.ty = CY - 135;
        }
      }, ev.cast * 1000);
    } else if (ev.type === 'anara_phase') {
      boss.subSprite = ev.mode;
      const stops = getAnaraStops();
      const sIdx = ev.stepIdx !== undefined ? ev.stepIdx : (ev.mode === 'umbral' ? 3 : 0);
      g.anaraStep = sIdx;
      const st = stops[sIdx] || stops[0];
      boss.tx = st.bx; boss.ty = st.by;
      if (ev.mode === 'umbral') {
        g.anaraCascade = null;
        g.anaraMoonwell = { phase: 2, progress: 0 };
        triggerPhaseTransition(2, '🌑 P2 · 月亮井由光转暗', '大团转左半外场继续 3-2-1 躲星落！中黑洞【全部上桥】驱散！', '#c084fc', 'transform');
        say(mt, '3连AOE结束进 P2！我拉左半外场避开右边星水，中黑洞全部上桥驱散!', 4.6);
      } else {
        g.anaraMoonwell = { phase: 1, progress: 0 };
      }
    } else if (ev.type === 'starfall_dance') {
      // Authentic WoW Forever Anara Starfall: snapshots EACH player's feet at cast completion (spread >=3 yds & step out on 3-2-1 Go!)
      const castDur = ev.cast || 2.7;
      const sfRad = ev.radius || 46;
      const nextStep = ev.stepIdx !== undefined ? ev.stepIdx : Math.min(5, (g.anaraStep || 0) + 1);
      g.starfallCountdown = { elapsed: 0, dur: castDur, lastNum: 4, goTimer: 0, radius: sfRad, nextStep };
      VOICE.cue('starfall_ready', true);
      say(mt, '⭐ Boss读条【星落】（锁定每人脚下）！保持分散并听 3、2、1 移出脚下星圈！', 3.0);
      boss.cast = {
        name: ev.name || '星落(每人脚下快照 · 3-2-1走!)', elapsed: 0, dur: castDur, interruptible: false,
        starfallRing: { radius: sfRad, color: '#38bdf8', perUnit: true },
        onFinish: () => {
          // Snapshot Starfall landing circles at EACH squad member's exact feet!
          const sfTargets = [p, g.squad[5], g.squad[6], g.squad[7], g.squad[8], g.squad[9], g.squad[10], g.squad[3]];
          for (const u of sfTargets) {
            if (!u) continue;
            g.hazards.push({
              x: u.x, y: u.y, radius: sfRad, dur: 1.25, maxDur: 1.25,
              color: '#38bdf8', label: u.isPlayer ? '脚下星落!' : '', kind: 'telegraph', isStarfall: true
            });
          }
          // Step whole raid + Boss forward ONE stop cleanly outside snapshotted Starfall circles!
          g.anaraStep = nextStep;
          const st = getAnaraStops()[nextStep];
          if (st) { boss.tx = st.bx; boss.ty = st.by; }
          if (g.starfallCountdown) g.starfallCountdown.goTimer = 1.35;
          VOICE.cue('starfall_go', true);
          say(dps1, '⚡ 走！！移出各自脚下星落圈，顺时针前移！', 2.8);
          addFloat(p.x, p.y - 36, '⚡ 走！躲开脚下星落！', '#2ee59d', 22);
        }
      };
    } else if (ev.type === 'anara_tank_fire') {
      const fireTank = boss.tankSwapped ? ot : mt;
      const swapTank = boss.tankSwapped ? mt : ot;
      boss.tankSwapped = !boss.tankSwapped;
      const fRad = ev.radius || 118;
      const fDur = ev.dur || 3.6;
      const fName = ev.name || (ev.mode === 'umbral' ? '暗影之火(坦20码炸弹!)' : '月光之火(坦20码炸弹!)');
      g.anaraTankFire = { tank: fireTank, timer: fDur, maxDur: fDur, radius: fRad, mode: ev.mode || 'lunar', name: fName };
      g.beams.push({ fromX: swapTank.x, fromY: swapTank.y, toX: boss.x, toY: boss.y, color: '#38bdf8', life: 0.65 });
      say(fireTank, `🔥 我中了【${fName}】！我马上跑离大团 20 码，大家千万别靠近我！`, 4.0);
      say(swapTank, '我已秒嘲接稳阿娜拉，让炸弹坦去外侧引爆！', 3.6);
      VOICE.cue('tank_swap', true);
    } else if (ev.type === 'anara_bulwark') {
      const bDur = ev.dur || 4.5;
      const bName = ev.name || (ev.mode === 'umbral' ? '暗影壁垒(按X停手!)' : '星界壁垒(按X停手!)');
      g.anaraBulwark = { timer: bDur, maxDur: bDur, mode: ev.mode || 'lunar', hitCount: 0, name: bName };
      g.vfx3d.push({ kind: 'shockwave', x: boss.x, y: boss.y, radius: 140, color: ev.mode === 'umbral' ? '#c084fc' : '#38bdf8', life: 0.7, maxLife: 0.7 });
      say(healer, `🛡️ 【${bName}】开启！全团立刻按 [X] 停手防抽干法力！`, 4.4);
      addFloat(boss.x, boss.y - 54, '🛡️ 抽蓝壁垒！立刻按 [X] 停手！', '#38bdf8', 22);
      VOICE.cue('boil_stop', true);
    } else if (ev.type === 'moon_cascade') {
      // P1 -> P2 Moonwell Full Light: Boss flies to center Moonwell and blasts 3 sequential heavy knockback AOEs!
      boss.tx = CX; boss.ty = CY;
      g.anaraMoonwell = { phase: 1.5, progress: 1.0 };
      triggerPhaseTransition(2, '✨ 月亮井满光 · 转阶段 3连击退AOE!', '阿娜拉飞回中场连放 3 次全屏击退 AOE！全团立刻钻进【6点石桥下】规避！', '#bae6fd', 'danger');
      say(mt, '✨ 月井光满了！Boss回中场放 3 连全屏击退AOE，所有人快钻【6点桥下】!', 4.6);
      VOICE.cue('los_bridge', true);
      g.anaraCascade = {
        wavesLeft: ev.waves || 3,
        waveNum: 0,
        interval: ev.waveInterval || 1.65,
        timer: ev.cast || 2.8
      };
      boss.cast = { name: '月井满光 · 3连击退AOE (快钻桥下!)', elapsed: 0, dur: (ev.cast || 2.8) + (ev.waveInterval || 1.65) * 2, interruptible: false };
    } else if (ev.type === 'anara_singularity') {
      // P3: Center Moonwell opens compact infinite Black Hole; Tank pulls Boss AWAY to 12 o'clock outer rim for full-raid DPS Rush before AOE kills everyone!
      boss.tx = CX; boss.ty = CY - 195;
      g.anaraCascade = null;
      g.anaraMoonwell = { phase: 3, progress: 1.0 };
      g.anaraSingularityTimer = ev.dur;
      g.anaraP3AoeCd = 1.9;
      triggerPhaseTransition(3, '🌑 P3 · 月井全暗 · 拉离黑洞 RUSH!', '中场刷出强吸黑洞 + 全团持续 AOE！坦克把 Boss 拉离黑洞至 12 点外场，AOE 死人前全力 RUSH！', '#a855f7', 'danger');
      say(mt, '🌑 月井全暗进 P3！我把 Boss 拉离中场黑洞去 12 点外场，DPS 全力 RUSH 在 AOE 死人前打掉！', 4.8);
      VOICE.cue('p3_blackhole', true);
    } else if (ev.type === 'minderel_p1_bear') {
      boss.shielded = true;
      g.whiteBear.active = true;
    } else if (ev.type === 'huntress_rage') {
      g.hazards.push({ x: CX - 220, y: CY - 55, radius: ev.radius, dur: ev.cast, maxDur: ev.cast, color: '#f472b6', label: '左女猎手·月神之怒(12码)', kind: 'telegraph' });
      VOICE.cue('dodge', true);
    } else if (ev.type === 'raptor_druid') {
      g.adds.push({
        id: `rap_${Date.now()}`, type: 'raptor', name: '冰岛猛禽德鲁伊',
        x: CX + 380, y: CY - 140, hp: ev.hp * 220, maxHp: ev.hp * 220, color: '#38bdf8',
        gate: true, hitFlash: 0, stunTimer: 0, casting: { name: '衰弱(打白熊!)', elapsed: 0, dur: ev.cast }
      });
      say(dps2, '右侧冰岛猛禽读条衰弱！按 [Q] 秒断!', 3.8);
      VOICE.cue('interrupt', true);
    } else if (ev.type === 'claw_druid') {
      const bNum = ev.bearNum || 1;
      g.adds.push({
        id: `claw_${Date.now()}_${bNum}`, type: 'claw_druid',
        name: ev.name || `狂暴狗熊#${bNum}(风筝不扛!)`,
        x: bNum % 2 === 1 ? CX + 390 : CX - 390,
        y: CY - 120,
        hp: (ev.hp || 9) * 220, maxHp: (ev.hp || 9) * 220, color: '#ef4444',
        gate: !ev.nonGate, bearNum: bNum, kiteByTank: true, zeroTouch: true, hitFlash: 0, stunTimer: 0
      });
      say(t3 || ot, `狂暴狗熊#${bNum} 扛不住我来风筝！全团别靠近，全力 RUSH 长者！`, 4.2);
      VOICE.cue('kite_spirit', true);
    } else if (ev.type === 'minderel_p2_unlock') {
      boss.shielded = false;
      if (g.whiteBear) { g.whiteBear.hp = 100; g.whiteBear.active = false; }
      triggerPhaseTransition(2, 'P2 · 白熊破盾 · 长者参战!', '阿拉罗满血破除无敌盾，全团全力输出麦德瑞尔！', '#34d399', 'transform');
      scoreGood(boss.x, boss.y, '白熊满血破盾 · 长者参战!');
    } else if (ev.type === 'alaro_stun') {
      // Jampanos Video #9 P2: White Bear Alaro periodically stuns Elder Minderel for breathing room!
      boss.stunnedTimer = ev.dur || 4.5;
      g.beams.push({ fromX: CX, fromY: CY + 35, toX: boss.x, toY: boss.y, color: '#ffdf33', life: 0.7 });
      spawnParticles(boss.x, boss.y, '#ffdf33', 18, 160);
      addFloat(boss.x, boss.y - 26, '🐻 阿拉罗昏迷长者!', '#ffdf33', 20);
      say(h1, '白熊昏迷长者了！趁机稳血全力输出!', 3.6);
    } else if (ev.type === 'boomerang_cyclone') {
      VOICE.cue('dodge', true);
      for (let i = 0; i < ev.count; i++) {
        const a = (i / ev.count) * Math.PI * 2 + 0.3;
        g.hazards.push({ x: boss.x, y: boss.y, startX: boss.x, startY: boss.y, angle: a, dist: 0, dir: 1, maxDist: 280, radius: 28, dur: 6.8, maxDur: 6.8, color: '#7dd3fc', label: '旋流之风', kind: 'boomerang' });
      }
    } else if (ev.type === 'stillwind_mode') {
      boss.subSprite = ev.mode;
      triggerPhaseTransition(
        ev.mode === 'frost' ? 2 : 1,
        ev.mode === 'frost' ? '❄️ 冰霜武装 · 寒冰破甲' : '🔥 火焰武装 · 燃烧之刃',
        ev.mode === 'frost' ? '注意冰冻陷阱 3 秒成型，吹风时站蓝冰面！' : '远离主坦脚下燃烧之刃 AoE！',
        ev.mode === 'frost' ? '#7dd3fc' : '#fb923c',
        'transform'
      );
    } else if (ev.type === 'frost_traps') {
      // Jampanos Video #10: Freezing Arrow traps arm after 3.0s; Tank moves first so whole raid moves as a unit!
      g.traps = [];
      for (let i = 0; i < ev.count; i++) {
        const a = (i / ev.count) * Math.PI * 2 + 0.6;
        g.traps.push({ x: CX + Math.cos(a) * 165, y: CY + Math.sin(a) * 110, r: 24, armTimer: ev.armDur || 3.0 });
      }
      boss.tx = CX + 85; boss.ty = CY - 25;
      if (ev.makeIcePatch) {
        g.icePatches.push({ x: CX - 15, y: CY - 65, r: 78 });
        say(ot, '冰冻陷阱 3 秒成型！全团跟坦克整体平移，吹风站蓝色安全冰面!', 4.5);
      }
      VOICE.cue('move_together', true);
    } else if (ev.type === 'owl_howling_wind') {
      g.windFromX = CX; g.windFromY = CY - 220;
      g.owl = { x: g.windFromX, y: g.windFromY, active: true };
      say(healer, '猫头鹰吹风！快站上蓝色冰面顶风!', 3.6);
      VOICE.cue('stand_ice', true);
      boss.cast = { name: ev.name, elapsed: 0, dur: ev.cast, interruptible: false, onFinish: () => { g.windTimer = ev.windDur; } };
    } else if (ev.type === 'serrated_barbs') {
      const barbTargets = randomTargets ? pickRandomTargets(6) : (ev.targets || ['player', 'melee1', 'melee3', 'ranged1', 'ranged2', 'heal2']);
      for (const k of barbTargets) {
        const u = byKey[k];
        if (u) u.debuffs.push({ name: ev.name || '锯齿倒钩(重流血)', icon: ev.icon || '🩸', dur: ev.dur || 9.0, maxDur: ev.dur || 9.0, kind: 'bleed_dot', tickCd: 1.6, dispellable: false, advice: ev.advice });
      }
      say(healer, '🩸 6人中了【锯齿倒钩】重流血！治疗全力点刷，大家千万别叠加吃技能！', 4.2);
      addFloat(p.x, p.y - 24, '🩸 锯齿倒钩重流血!', '#ef4444', 18);
    } else if (ev.type === 'stillwind_enrage') {
      g.stillwindEnraged = true;
      g.vfx3d.push({ kind: 'shockwave', x: boss.x, y: boss.y, radius: 185, color: '#ef4444', life: 0.8, maxLife: 0.8 });
      triggerPhaseTransition(3, '💢 15% 狂暴 · 全力 RUSH!', '追踪者静风进入 15% 狂暴！攻速与伤害暴涨，开大招顶风击杀！', '#ef4444', 'danger');
      say(mt, '💢 Boss 15% 狂暴了！减伤全开，DPS 爆发全开 RUSH 击杀！', 4.2);
    } else if (ev.type === 'council_barkskin') {
      const targetNode = g.councilNodes[ev.nodeIdx !== undefined ? ev.nodeIdx : 2];
      if (targetNode) {
        targetNode.barkskinTimer = ev.dur || 10.0;
        g.vfx3d.push({ kind: 'shockwave', x: targetNode.x, y: targetNode.y, radius: 96, color: '#f59e0b', life: 0.65, maxLife: 0.65 });
        addFloat(targetNode.x, targetNode.y - 38, '🛡️ 树皮术 -75% 减伤 · 立刻转火!', '#f59e0b', 18);
        say(dps1, `🛡️ 【${targetNode.shortName}】套上树皮术(-75%减伤)了！立刻左键点其他无盾 Boss 转火！`, 4.4);
      }
    } else if (ev.type === 'bd_snowball') {
      const cnt = ev.count || 2;
      const baseA = Math.atan2(p.y - boss.y, p.x - boss.x);
      VOICE.cue('dodge', true);
      for (let k = 0; k < cnt; k++) {
        const a = baseA + (k - (cnt - 1) / 2) * 0.36;
        g.hazards.push({
          x: boss.x + Math.cos(a) * 34, y: boss.y + Math.sin(a) * 34,
          vx: Math.cos(a) * 195, vy: Math.sin(a) * 195,
          radius: 26, dur: 4.5, maxDur: 4.5,
          color: '#e0f2fe', label: '滚雪巨石', kind: 'radial_orb', isSnowball: true
        });
      }
      say(r2, '⛄ 寒嚎掷出【滚雪巨石】！横向侧移躲开雪球路线！', 3.4);
    } else if (ev.type === 'bd_frigid_squall') {
      const pDur = ev.pullDur || 3.6;
      g.bdSquall = { timer: pDur, maxDur: pDur, slamRadius: ev.slamRadius || 155 };
      boss.cast = { name: ev.name || '刺骨寒风(逆风外跑!)', elapsed: 0, dur: pDur, interruptible: false };
      say(mt, '🌪️【刺骨寒风】强力拉人！全团一直往外跑，拉完立刻远离落地红圈！', 4.0);
      VOICE.cue('dodge_wind', true);
    } else if (ev.type === 'bd_totem_combo') {
      const list = ev.totems || ['fire', 'water'];
      const meta = {
        fire:  { name: '🔥 火焰图腾(第1优先!)', color: '#ef4444', hp: 520, ox: -145, oy: -40 },
        water: { name: '💧 流水图腾(破泡救人#2)', color: '#38bdf8', hp: 520, ox: 145,  oy: -40 },
        wind:  { name: '🌪️ 狂风图腾(Boss攻速#3)', color: '#f59e0b', hp: 500, ox: -110, oy: 105 },
        earth: { name: '🪨 大地图腾(拆掉清怪#4)', color: '#a3e635', hp: 520, ox: 110,  oy: 105 }
      };
      for (const tk of list) {
        const m = meta[tk] || meta.fire;
        const tx = boss.x + m.ox, ty = boss.y + m.oy;
        const pt = { x: tx, y: ty };
        clampToEllipse(pt, ARX - 55, ARY - 45);
        const tid = `totem_${tk}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
        g.adds.push({
          id: tid, type: 'totem', totemKind: tk, name: m.name,
          x: pt.x, y: pt.y, hp: m.hp, maxHp: m.hp, color: m.color,
          gate: tk === 'fire' || tk === 'water', pulseCd: 1.6, hitFlash: 0, stunTimer: 0
        });
        if (tk === 'earth') {
          for (let ei = 0; ei < 2; ei++) {
            g.adds.push({
              id: `ee_${Date.now()}_${ei}`, type: 'earth_elem', parentTotemId: tid, name: '大地元素(拆土图腾即灭)',
              x: pt.x + (ei === 0 ? -36 : 36), y: pt.y + 28, hp: 900, maxHp: 900, color: '#a3e635',
              doNotKill: false, hitFlash: 0, stunTimer: 0
            });
          }
        }
      }
      say(dps1, '⚡ 图腾落地！严格按【🔥火 → 💧水 → 🌪️风 → 🪨土】顺序左键集火拆掉！', 4.2);
      VOICE.cue('switch_adds', true);
    } else if (ev.type === 'bd_spider_fixate') {
      const fDur = ev.dur || 6.5;
      g.bdFixate = { timer: fDur, maxDur: fDur, target: p };
      const wc = ev.webCount || 3;
      for (let wi = 0; wi < wc; wi++) {
        const wa = (wi / wc) * Math.PI * 2 + g.elapsed * 0.5;
        const wp = { x: CX + Math.cos(wa) * 235, y: CY + Math.sin(wa) * 135 };
        clampToEllipse(wp, ARX - 45, ARY - 35);
        g.hazards.push({ x: wp.x, y: wp.y, radius: 52, dur: 14, maxDur: 14, color: '#e2e8f0', label: '减速蛛网', kind: 'spider_web' });
      }
      say(mt, '🕷️ 恐网者卡利斯红线锁定你了！绕大蜘蛛外围风筝，千万别踩白色减速蛛网！', 4.2);
      VOICE.cue('kite_spirit', true);
    } else if (ev.type === 'bd_power_overwhelming') {
      const pDur = ev.dur || 16.0;
      g.bdPower = { timer: pDur, maxDur: pDur, stacks: 1, stackCd: 1.8, maxStacks: ev.maxStacks || 8 };
      g.hasteBuffTimer = Math.max(g.hasteBuffTimer, pDur);
      addFloat(p.x, p.y - 30, '⚡ 获得【压倒之力】极速暴涨!', '#38bdf8', 20);
      say(healer, '⚡ 你获得了【压倒之力】极速飙升！快杀小软留绿水，叠到 4–6 层去踩绿水消层！', 4.4);
    } else if (ev.type === 'bd_amethyst_expulsion') {
      g.hazards.push({
        x: boss.x, y: boss.y, radius: ev.radius || 66, dur: 9999, maxDur: 9999, grace: 1.8,
        color: '#a855f7', label: '永久大紫水晶', kind: 'mushroom_patch'
      });
      g.vfx3d.push({ kind: 'shockwave', x: boss.x, y: boss.y, radius: 140, color: '#c084fc', life: 0.7, maxLife: 0.7 });
      const stops = [
        { x: CX, y: CY - 140 },
        { x: CX + 225, y: CY - 55 },
        { x: CX + 130, y: CY + 125 },
        { x: CX - 195, y: CY + 95 }
      ];
      g.bdAmethystStep = (ev.stepIdx || ((g.bdAmethystStep || 0) + 1)) % stops.length;
      const ns = stops[g.bdAmethystStep];
      boss.tx = ns.x; boss.ty = ns.y;
      say(mt, '💜 脚下刷出永久【大紫水晶】！我顺时针拉去下一外墙点，大家立刻远离旧紫晶！', 4.2);
      VOICE.cue('move_together', true);
    } else if (ev.type === 'bd_arcane_orb_soak') {
      const castDur = ev.cast || 3.4;
      const soakPt = ev.waveNum % 2 === 1 ? { x: CX - 115, y: CY + 95 } : { x: CX + 115, y: CY + 95 };
      const hasVuln = p.debuffs.some((d) => d.kind === 'arcane_vuln');
      g.bdOrbs.push({
        x: soakPt.x, y: soakPt.y, radius: ev.radius || 68,
        timer: castDur, maxDur: castDur, vulnDur: ev.vulnDur || 14.0, waveNum: ev.waveNum || 1
      });
      say(healer, hasVuln ? '⚠️ 你身上还带【+500%奥术脆弱】！这波奥术宝珠千万别进圈，让 B 组队友分摊！' : '🔮【奥术宝珠】来袭！你目前无易伤，立刻站进蓝色分摊圈帮队友吃球！', 4.2);
      VOICE.cue(hasVuln ? 'dodge' : 'stack_up', true);
    } else if (ev.type === 'bd_primal_attraction') {
      const cnt = ev.count || 1;
      for (let ci = 0; ci < cnt; ci++) {
        const sx = ci === 0 ? CX - 260 : CX + 260;
        const sy = CY + 135;
        g.adds.push({
          id: `charm_${Date.now()}_${ci}`, type: 'charmed_ally', name: '💘 被魅惑的队友(速打破控!)',
          x: sx, y: sy, hp: (ev.hp || 3.0) * 220, maxHp: (ev.hp || 3.0) * 220, color: '#f43f5e',
          gate: true, walksToBoss: true, isCharmedAlly: true, hitFlash: 0, stunTimer: 0
        });
      }
      say(dps2, '💘 队友被【原始吸引】魅惑走向 Boss！第一时间集火打破护盾救人！', 4.2);
      VOICE.cue('switch_adds', true);
    } else if (ev.type === 'bd_sonya_blink_fan') {
      const bx = p.x + (Math.random() < 0.5 ? -42 : 42);
      const by = p.y - 36;
      const bp = { x: bx, y: by };
      clampToEllipse(bp, ARX - 50, ARY - 40);
      boss.x = bp.x; boss.y = bp.y; boss.tx = bp.x; boss.ty = bp.y;
      g.vfx3d.push({ kind: 'shockwave', x: boss.x, y: boss.y, radius: 78, color: '#c084fc', life: 0.45, maxLife: 0.45 });
      g.hazards.push({
        x: boss.x, y: boss.y, radius: ev.radius || 130, dur: ev.cast || 1.8, maxDur: ev.cast || 1.8,
        color: '#ef4444', label: '闪现·刀扇(立刻出圈!)', kind: 'telegraph'
      });
      say(mt, '🗡️ 索尼娅闪现到人群放【刀扇】！立刻移出红色范围圈！', 3.4);
      VOICE.cue('dodge', true);
    } else if (ev.type === 'bd_sonya_avatar') {
      boss.shielded = true;
      g.adds.push({
        id: `avatar_${Date.now()}`, type: 'sonya_avatar', name: '👻 复仇化身(秒杀破99%无敌!)',
        x: CX + 135, y: CY - 45, hp: (ev.hp || 9.5) * 220, maxHp: (ev.hp || 9.5) * 220, color: '#a855f7',
        gate: true, hitFlash: 0, stunTimer: 0
      });
      triggerPhaseTransition(2, '👻 22% P2 · 复仇化身降临!', '索尼娅开启 99% 减伤无敌！全团立刻转火秒杀【复仇化身】破盾！', '#a855f7', 'transform');
      say(dps1, '👻 索尼娅 99% 无敌了！所有人立刻转火集火秒杀【复仇化身】！', 4.4);
      VOICE.cue('switch_adds', true);
    } else if (ev.type === 'bd_infernal_rain') {
      const cnt = ev.count || 4;
      const delay = ev.cast || 2.0;
      const pts = [{ x: p.x, y: p.y }];
      for (let k = 1; k < cnt; k++) {
        const a = (k / cnt) * Math.PI * 2 + g.elapsed;
        const rp = { x: CX + Math.cos(a) * 210, y: CY + Math.sin(a) * 125 };
        clampToEllipse(rp, ARX - 48, ARY - 38);
        pts.push(rp);
      }
      for (const pt of pts) {
        g.hazards.push({ x: pt.x, y: pt.y, radius: 58, dur: delay, maxDur: delay, color: '#22c55e', label: '混沌之雨·地狱火', kind: 'telegraph' });
      }
      VOICE.cue('dodge', true);
      setTimeout(() => {
        if (!g || g.ended) return;
        const ac = ev.addCount || 2;
        for (let ai = 0; ai < ac; ai++) {
          const sp = pts[ai % pts.length];
          g.adds.push({
            id: `fel_${Date.now()}_${ai}`, type: ai === 0 ? 'fel_imp' : 'fel_infernal',
            name: ai === 0 ? '🔥 邪能小鬼(按Q断邪能箭!)' : '☄️ 燃烧地狱火(速清!)',
            x: sp.x, y: sp.y, hp: 620, maxHp: 620, color: '#22c55e',
            gate: true, hitFlash: 0, stunTimer: 0,
            casting: ai === 0 ? { name: '邪能箭(必按Q秒断!)', elapsed: 0, dur: 3.4 } : null
          });
        }
        VOICE.cue('interrupt', true);
        say(dps2, '🔥 地狱火与邪能小鬼落地！按 [Q] 秒断小鬼读条并集火清怪！', 3.8);
      }, delay * 1000);
    } else if (ev.type === 'onyxia_phase') {
      if (ev.mode === 'p1') {
        g.onyxiaAir = false;
        boss.tx = CX; boss.ty = CY - 150; boss.facing = -Math.PI / 2;
        say(mt, '🔥 P1 我拉黑龙到 12 点北墙头朝外！全团站龙身两侧，绝不站头前和龙尾！', 4.4);
      } else if (ev.mode === 'p2') {
        g.onyxiaAir = true;
        boss.tx = CX; boss.ty = CY - 45;
        triggerPhaseTransition(2, '🛫 P2 (65%) · 奥妮克希亚展翅升空!', '8 码分散躲火球、清左右蛋穴雏龙、按 [Q] 断守卫冲击新星、躲深呼吸！', '#f97316', 'transform');
        say(healer, '🛫 65% 黑龙上天了！全团 8 码分散，副坦准备接左右蛋穴雏龙和巢穴守卫！', 4.4);
      } else if (ev.mode === 'p3') {
        g.onyxiaAir = false;
        boss.tx = CX; boss.ty = CY - 150; boss.facing = -Math.PI / 2;
        triggerPhaseTransition(3, '🛬 P3 (40%) · 黑龙重重落地!', '主坦重新拉回 12 点北墙！准备按 [E] 秒解【低沉咆哮】群体恐惧 + 躲熔岩地裂！', '#ef4444', 'danger');
        say(mt, '🛬 40% 黑龙落地！DPS 稍稳仇恨，我立刻把龙头重新摆回 12 点北墙！', 4.4);
      }
    } else if (ev.type === 'onyxia_tail_sweep') {
      VOICE.cue('dodge', true);
      const tailAng = boss.facing + Math.PI;
      boss.cast = {
        name: ev.name || '龙尾扫击(勿站正后方!)', elapsed: 0, dur: ev.cast || 1.7, interruptible: false,
        cone: { radius: ev.radius || 175, angle: ev.angle || 1.05, overrideAngle: tailAng },
        onFinish: () => {
          g.shake = 9;
          const dx = p.x - boss.x, dy = p.y - boss.y, d = Math.hypot(dx, dy);
          const da = Math.abs(Math.atan2(Math.sin(Math.atan2(dy, dx) - tailAng), Math.cos(Math.atan2(dy, dx) - tailAng)));
          if (d < (ev.radius || 175) && da < (ev.angle || 1.05) / 2) {
            loseHeart('站在奥妮克希亚正后方吃到【龙尾扫击】，被扫飞进龙蛋穴孵出大量雏龙！');
            for (let wi = 0; wi < 2; wi++) {
              g.adds.push({ id: `whelp_ex_${Date.now()}_${wi}`, type: 'onyxia_whelp', name: '孵化的黑龙雏龙', x: CX + (wi === 0 ? -360 : 360), y: CY, hp: 420, maxHp: 420, color: '#f97316', hitFlash: 0, stunTimer: 0 });
            }
          } else {
            scoreGood(p.x, p.y, '🐉 完美站龙身侧翼躲开龙尾扫击!');
          }
        }
      };
    } else if (ev.type === 'onyxia_lair_guard') {
      const wc = ev.count || 3;
      for (let wi = 0; wi < wc; wi++) {
        const left = wi % 2 === 0;
        g.adds.push({
          id: `whelp_${Date.now()}_${wi}`, type: 'onyxia_whelp', name: '奥妮克希亚雏龙',
          x: left ? CX - 380 : CX + 380, y: CY - 40 + wi * 38,
          hp: 420, maxHp: 420, color: '#fb923c', gate: false, hitFlash: 0, stunTimer: 0
        });
      }
      g.adds.push({
        id: `guard_${Date.now()}`, type: 'onyxia_guard', name: '🔥 巢穴守卫(按Q断冲击新星!)',
        x: CX + 275, y: CY - 75, hp: 1350, maxHp: 1350, color: '#ef4444',
        gate: true, hitFlash: 0, stunTimer: 0,
        casting: { name: '冲击新星(12码·必按Q秒断!)', elapsed: 0, dur: 4.0 }
      });
      VOICE.cue('interrupt', true);
      say(ot, '🐉 左右蛋穴刷雏龙与无限服精英【巢穴守卫】！立刻按 [Q] 秒断守卫【冲击新星】！', 4.4);
    } else if (ev.type === 'onyxia_deep_breath') {
      const castDur = ev.cast || 3.1;
      const bWidth = ev.width || 155;
      // Onyxia flies to North-West corner and prepares a full-room diagonal Deep Breath across the center!
      const sx = CX - 340, sy = CY - 170;
      const ex = CX + 340, ey = CY + 170;
      boss.tx = sx; boss.ty = sy;
      g.onyxiaBreath = { sx, sy, ex, ey, width: bWidth, timer: castDur, maxDur: castDur };
      VOICE.cue('dodge_front', true);
      showBanner('🔥 “奥妮克希亚深深地吸了一口气……”——立刻垂直向东北/西南两侧边缘狂奔躲开【深呼吸】火道！', 4.2);
      say(mt, '🔥 深呼吸！！全团立刻垂直跑离中央斜向烈焰火道，紧贴东北或西南边缘！', 4.4);
    } else if (ev.type === 'council_hurricane') {
      // Jampanos OXM #11: Hurricane lands on East Sendariel -> Raid & Sendariel rotate counterclockwise North!
      g.councilHurricaneTimer = ev.dur;
      g.councilHurricaneSpot = { x: CX + 245, y: CY - 25, r: ev.radius || 135 };
      say(ot, '东侧出30秒飓风！全团跟我沿东→北弧线逆时针轮转躲绿风!', 4.5);
      VOICE.cue('dodge_wind', true);
    } else if (ev.type === 'council_tranq') {
      // Jampanos Video #11: Hunter uses Tranquilizing Shot (looted from Stillwind!) to dispel Baelin's Tiger's Lust!
      const berin = g.councilNodes[1];
      if (berin) {
        g.beams.push({ fromX: r3.x, fromY: r3.y, toX: berin.x, toY: berin.y, color: '#ffdf33', life: 0.75 });
        spawnParticles(berin.x, berin.y, '#ffdf33', 14, 140);
        addFloat(berin.x, berin.y - 20, '🏹 宁神射击驱散猛虎之怒!', '#ffdf33', 16);
        say(r3, '已用宁神射击秒驱贝林【猛虎之怒】!', 3.6);
      }
    } else if (ev.type === 'starsong_los') {
      const star = g.councilNodes[3];
      say(healer, '西北星歌读条星涌！快躲石柱后面卡视野!', 3.2);
      VOICE.cue('los_pillar', true);
      boss.cast = {
        name: ev.name, elapsed: 0, dur: ev.cast, interruptible: false, losFrom: { x: star.x, y: star.y },
        onFinish: () => {
          if (!isBehindPillar(p.x, p.y, star.x, star.y)) loseHeart('未躲到石柱后卡视野，吃到星歌【星涌术】！');
          else scoreGood(p.x, p.y, '完美石柱 LoS 规避星涌!');
        }
      };
    } else if (ev.type === 'emerald_lightning_bait') {
      say(r3, '3名远程在外围分散分担翡翠闪电，别贴近我们!', 3.6);
      VOICE.cue('spread', true);
      boss.cast = {
        name: ev.name, elapsed: 0, dur: ev.cast, interruptible: false,
        onFinish: () => {
          const rangedSoakers = [r1, r2, r3];
          let chained = false;
          for (const rk of rangedSoakers) {
            g.beams.push({ fromX: boss.x, fromY: boss.y, toX: rk.x, toY: rk.y, color: '#22d3ee', life: 0.7 });
            if (Math.hypot(p.x - rk.x, p.y - rk.y) < ev.chainRange) {
              g.beams.push({ fromX: rk.x, fromY: rk.y, toX: p.x, toY: p.y, color: '#e879f9', life: 0.7 });
              chained = true;
            }
          }
          if (chained) loseHeart('站得太靠近外围吃【翡翠闪电】的远程，引发连锁弹跳！');
          else scoreGood(p.x, p.y, '完美与外围远程错开规避翡翠闪电!');
        }
      };
    } else if (ev.type === 'nythus_dream') {
      // Jampanos Video #12: 100% Mana -> Knockback + 30s +15% Haste / +1000% Mana Regen -> 10s Boss Stun +200% Damage!
      boss.subSprite = 'winged';
      g.nythusDreamTimer = ev.pulseDur;
      g.hasteBuffTimer = 22.0;
      triggerPhaseTransition(2, '🐉 100 能量 · 翡翠梦境震荡!', '全团击退并获得 +15% 急速，即将进入 10 秒 200% 易伤斩杀期！', '#2dd4bf', 'transform');
      const ka = Math.atan2(p.y - boss.y, p.x - boss.x);
      p.x += Math.cos(ka) * 58; p.y += Math.sin(ka) * 58;
      clampToEllipse(p, ARX - 24, ARY - 20);
      addFloat(p.x, p.y - 20, '⚡ 全团急速+15% & 无限蓝!', '#22d3ee', 18);
      say(healer, '100能量击退！全团急速+15%爆发，准备接10秒昏迷双倍易伤!', 4.4);
      setTimeout(() => {
        if (g && !g.ended && g.cfg.id === 'nythus') {
          g.boss.vulnTimer = ev.vulnDur;
          g.boss.stunnedTimer = ev.vulnDur;
          showBanner('✨ 尼苏斯昏迷 10 秒 + 200% 双倍易伤！急速泡泡猛压至 10% 血！', 4.2);
        }
      }, ev.pulseDur * 1000);
    } else if (ev.type === 'wk_form') {
      boss.subSprite = ev.form;
      const wkInfo = {
        raven:  ['🦅 渡鸦形态 · 暗影狂啸', '全团中场抱团，按 [E] 秒驱 5 人恐惧！', '#818cf8'],
        lizard: ['⚡ 雷霆蜥蜴形态 · 闪电链', '主坦孤立站北配根基图腾，大团远离主坦 15 码！', '#fbbf24'],
        spider: ['🕷️ 虚空巨蛛形态 · 丝质坟墓', '全团抱紧 Boss 脚下，集火秒破丝茧救人！', '#c084fc'],
        wild:   ['🦌 P2 终极形态 · 荒野之神觉醒!', '躲开 3 大绿色同化回血圈，北侧根基图腾吃闪电链！', '#34d399']
      }[ev.form] || ['形态切换', '注意应对新形态技能！', '#34d399'];
      triggerPhaseTransition(ev.form === 'wild' ? 2 : 1, wkInfo[0], wkInfo[1], wkInfo[2], 'transform');
      if (ev.form === 'lizard' || ev.form === 'wild') say(mt, '我孤立站北配【根基图腾】吃闪电链，全员别贴我!', 4.4);
      else if (ev.form === 'spider') { say(dps1, '蜘蛛形态！全员立刻抱紧 Boss 脚下破丝茧!', 3.6); VOICE.cue('stack_up', false); }
    } else if (ev.type === 'tank_chain_lightning') {
      say(mt, '闪电链锁定北侧！根基图腾护坦，大团远离主坦 15 码!', 3.4);
      VOICE.cue('spread', true);
      boss.cast = {
        name: ev.name, elapsed: 0, dur: ev.cast, interruptible: false,
        ring: { x: mt.x, y: mt.y, radius: ev.tankSafeR, color: '#38bdf8' },
        onFinish: () => {
          // Grounding Totem next to MT absorbs lightning visually!
          g.beams.push({ fromX: boss.x, fromY: boss.y, toX: mt.x + 34, toY: mt.y + 8, color: '#38bdf8', life: 0.7 });
          addFloat(mt.x + 34, mt.y - 14, '⚡ 根基图腾吸收!', '#38bdf8', 15);
          if (Math.hypot(p.x - mt.x, p.y - mt.y) < ev.tankSafeR) {
            g.beams.push({ fromX: mt.x, fromY: mt.y, toX: p.x, toY: p.y, color: '#ff3b5c', life: 0.7 });
            loseHeart('太靠近孤立主坦，被闪电链连跳炸团！');
          } else scoreGood(p.x, p.y, '完美远离孤立主坦+根基图腾化解闪电链!');
        }
      };
    } else if (ev.type === 'lizard_charge_slam') {
      const cx = p.x, cy = p.y;
      boss.x = boss.tx = cx; boss.y = boss.ty = cy;
      g.shake = 7;
      say(dps1, '蜥蜴冲锋落地！立刻撤出 15 码大红圈!', 3.2);
      VOICE.cue('dodge', true);
      boss.cast = {
        name: ev.name, elapsed: 0, dur: ev.cast, interruptible: false,
        ring: { x: cx, y: cy, radius: ev.radius, color: '#f59e0b' },
        onFinish: () => {
          g.shake = 10;
          boss.tx = CX; boss.ty = CY - 25; // Pull Wild King back to center!
          if (Math.hypot(p.x - cx, p.y - cy) <= ev.radius) loseHeart('冲锋落地未撤出 15 码，吃到【野蛮猛击】昏迷！');
          else scoreGood(p.x, p.y, '迅速撤出 15 码野蛮猛击!');
        }
      };
    } else if (ev.type === 'wk_spirits_start') {
      // Jampanos Video #13 (final_step_137.png): Wild Spirits spawn on outer rim with bright RED/BLUE FIXATE BEAMS!
      for (let i = 0; i < ev.count; i++) {
        const a = (i / ev.count) * Math.PI * 2 + Math.random() * 1.1;
        const tgt = i === 0 ? p : [r1, r2, m2][i % 3];
        g.adds.push({
          id: `wisp_${Date.now()}_${i}`, type: 'wild_spirit', name: '荒野之灵(零碰身!)',
          x: CX + Math.cos(a) * 410, y: CY + Math.sin(a) * 215,
          hp: ev.hp * 200, maxHp: ev.hp * 200, color: '#2dd4bf',
          fixateTarget: tgt, beamColor: i === 0 ? '#ff3b5c' : '#38bdf8',
          gate: true, chasesPlayer: i === 0, zeroTouch: true, hitFlash: 0, stunTimer: 0
        });
      }
      say(r1, '红蓝射线点名【荒野之灵】！远离场边、把灵魂穿过Boss顺劈!', 4.2);
      VOICE.cue('kite_spirit', true);
    } else if (ev.type === 'assimilation_pool') {
      VOICE.cue('dodge_green', true);
      // Jampanos Video #13 P2: 3 massive green Assimilation circles that HEAL the Wild King if hit!
      for (let i = 0; i < ev.count; i++) {
        const a = (i / ev.count) * Math.PI * 2 + 0.5;
        g.hazards.push({
          x: CX + Math.cos(a) * 185, y: CY + Math.sin(a) * 110,
          radius: ev.radius, dur: ev.dur, maxDur: ev.dur, grace: 1.6,
          color: '#22c55e', label: '同化(踩中回血!)', kind: 'mushroom_patch', healsBossOnHit: true
        });
      }
    }
  }

  function isBehindPillar(px, py, sx, sy) {
    for (const pil of g.pillars) {
      const dx = px - sx, dy = py - sy, l2 = dx * dx + dy * dy;
      if (l2 < 1) continue;
      const t = Math.max(0, Math.min(1, ((pil.x - sx) * dx + (pil.y - sy) * dy) / l2));
      if (Math.hypot(sx + t * dx - pil.x, sy + t * dy - pil.y) < pil.r + 4) return true;
    }
    return false;
  }

  function getActiveGateText() {
    if (g.gloomSearch && !g.gloomSearch.found) return '🌫️ 开局迷雾寻怪：跟随坦克在浓雾中寻找 Boss 与 120万浓雾潜伏者！';
    if (g.whiteBear && g.whiteBear.active) {
      const rCnt = g.adds.filter((a) => a.type === 'moon_rider' && a.hp > 0).length;
      return `🐻 P1 奶满白熊进P2 (${Math.round(g.whiteBear.hp)}%)${rCnt > 0 ? ` · 优先杀双月光骑兵(剩${rCnt})` : ' · 双骑兵已清!'}`;
    }
    if (g.ghostFleeing) return '✨ 卡斯里斯已压至 40%，正在飞离战场！';
    if (g.ghostBoss) return `👻 P2 限时爆发：压幽灵至 40% (当前 ${Math.max(40, Math.round((g.ghostBoss.hp / g.ghostBoss.maxHp) * 100))}% · 剩 ${Math.max(0, g.ghostBoss.windowTimer).toFixed(1)}s)`;
    if (g.shieldGate) return `🛡️ 目标：击破精灵龙棱彩神盾 (${Math.round((g.shieldGate.hp / g.shieldGate.maxHp) * 100)}%)`;
    const gateAdds = g.adds.filter((a) => a.gate);
    if (gateAdds.length > 0) return `👾 机制节点：清理 ${gateAdds[0].name} (剩 ${gateAdds.length} 只)`;
    return null;
  }

  // --- Active 11/12-Hero Raid AI Choreography Engine (2-3T + 2H + 3M + 3R) ---
  function positionSquadOptimal(dt, snap = false) {
    const cfg = g.cfg;
    const boss = g.boss;
    const [, mt, ot, h1, h2, m1, m2, m3, r1, r2, r3] = g.squad;
    const t3 = g.squad.find((u) => u.id === 'tank3') || null;
    const aiTeam = g.squad.slice(1);

    // Smooth Boss relocation to optimal tank position (faster when kiting out of acid pools!)
    const bdx = boss.tx - boss.x, bdy = boss.ty - boss.y, bd = Math.hypot(bdx, bdy);
    const bossMoveSpd = (cfg.id === 'gharalis' && bd > 36) ? 165 : 95;
    if (snap) { boss.x = boss.tx; boss.y = boss.ty; }
    else if (bd > 4) { boss.x += (bdx / bd) * bossMoveSpd * dt; boss.y += (bdy / bd) * bossMoveSpd * dt; }

    // Swap MT/OT visual anchor slightly whenever tankSwapped toggles!
    const tLead = boss.tankSwapped ? ot : mt;
    const tOff = boss.tankSwapped ? mt : ot;

    // Default clean formation around Boss
    tLead.tx = boss.x - 16; tLead.ty = boss.y - 68;
    tOff.tx = boss.x + 28;  tOff.ty = boss.y - 64;
    if (t3) { t3.tx = boss.x - 52; t3.ty = boss.y - 58; }
    m1.tx = boss.x - 42;    m1.ty = boss.y + 62;
    m2.tx = boss.x;         m2.ty = boss.y + 70;
    m3.tx = boss.x + 42;    m3.ty = boss.y + 62;
    h1.tx = CX - 85;        h1.ty = CY + 120;
    h2.tx = CX + 85;        h2.ty = CY + 120;
    r1.tx = CX - 190;       r1.ty = CY + 100;
    r2.tx = CX;             r2.ty = CY + 165;
    if (r3) { r3.tx = CX + 190; r3.ty = CY + 100; }

    if (cfg.id === 'bandalar') {
      // Method 01_bandalar.jpg exact 3 shields: MT at 12 o'clock + OT & T3 side-by-side behind melee gathering Treants!
      mt.tx = CX; mt.ty = CY - 205;
      ot.tx = g.adds.length > 0 ? CX - 24 : CX - 22;
      ot.ty = g.adds.length > 0 ? CY - 34 : CY - 45;
      if (t3) {
        t3.tx = g.adds.length > 0 ? CX + 24 : CX + 22;
        t3.ty = g.adds.length > 0 ? CY - 34 : CY - 45;
      }
      m1.tx = CX - 46; m1.ty = CY - 82;
      m2.tx = CX;      m2.ty = CY - 72;
      m3.tx = CX + 46; m3.ty = CY - 82;
      h1.tx = CX - 65; h1.ty = CY + 155;
      h2.tx = CX + 65; h2.ty = CY + 155;
      r1.tx = CX - 245; r1.ty = CY + 62;
      r2.tx = CX;       r2.ty = CY + 195;
      r3.tx = CX + 245; r3.ty = CY + 62;
    } else if (cfg.id === 'ancient_decay') {
      // Method 02_decay.jpg: 3-Tank rotation at 12 o'clock north; Melee/Healers/Ranged stacked behind Boss!
      const walkOff = g.putrefactionTimer > 0 ? (7.0 - g.putrefactionTimer) * 32 : 0;
      tLead.tx = boss.x - 28; tLead.ty = boss.y - 68;
      tOff.tx = boss.x + 28;  tOff.ty = boss.y - 68;
      if (t3) { t3.tx = boss.x; t3.ty = boss.y - 84; }
      m1.tx = boss.x - 32 + walkOff * 0.15; m1.ty = boss.y + 66;
      m2.tx = boss.x + walkOff * 0.15;      m2.ty = boss.y + 72;
      m3.tx = boss.x + 32 + walkOff * 0.15; m3.ty = boss.y + 66;
      h1.tx = boss.x - 38 + walkOff * 0.18; h1.ty = boss.y + 108;
      h2.tx = boss.x + 38 + walkOff * 0.18; h2.ty = boss.y + 108;
      r1.tx = boss.x - 62 + walkOff * 0.18; r1.ty = boss.y + 142;
      r2.tx = boss.x + walkOff * 0.18;      r2.ty = boss.y + 148;
      r3.tx = boss.x + 62 + walkOff * 0.18; r3.ty = boss.y + 142;
    } else if (cfg.id === 'battalion') {
      // 3-Tank Time-Lost Battalion with early-unlock tank taunt handoff:
      // bossTank holds active boss; wakeTank intercepts waking boss (or pre-stages at next sleeping boss); Tank 3 handles adds!
      const { bossTank, wakeTank } = getBattalionTanks(boss.battalionActive, boss.battalionCycle);
      const wakeTarget = boss.battalionWakeIdx >= 0 ? g.battalionTrio[boss.battalionWakeIdx] : null;
      const standbyTarget = wakeTarget || g.battalionTrio[(boss.battalionActive + 1) % 3];
      bossTank.tx = boss.x; bossTank.ty = boss.y - 68;
      if (wakeTarget) {
        wakeTank.tx = wakeTarget.x - (wakeTarget.x > CX ? 36 : -36);
        wakeTank.ty = wakeTarget.y + 46;
      } else {
        wakeTank.tx = standbyTarget ? standbyTarget.x : boss.x + 76;
        wakeTank.ty = standbyTarget ? standbyTarget.y + 52 : boss.y + 42;
      }
      if (t3) {
        t3.tx = g.adds.length > 0 ? boss.x + 66 : CX + 55;
        t3.ty = g.adds.length > 0 ? boss.y + 42 : CY + 62;
      }
      m1.tx = boss.x - 66; m1.ty = boss.y + 42;
      m2.tx = boss.x - 24; m2.ty = boss.y + 68;
      m3.tx = boss.x + 28; m3.ty = boss.y + 66;
      h1.tx = CX - 195; h1.ty = CY + 85;
      h2.tx = CX + 175; h2.ty = CY + 90;
      r1.tx = CX - 110; r1.ty = CY + 148;
      r2.tx = CX + 10;  r2.ty = CY + 168;
      r3.tx = CX + 275; r3.ty = CY + 25;
    } else if (cfg.id === 'gloomlurker') {
      // 3-Tank #4 Old Gloomlurker Authentic Fog-Search + Tree-Back + Healer-Range 120W + Pull-Away Horror!
      const gs = g.gloomSearch;
      if (gs && !gs.found) {
        // Opening Fog Search Phase: Raid sweeps together in formation behind the 3 Tanks searching the mist!
        const wp = gs.waypoints[Math.min(gs.wpIdx, gs.waypoints.length - 1)] || { x: CX, y: CY };
        mt.tx = wp.x - 18; mt.ty = wp.y;
        ot.tx = wp.x + 28; ot.ty = wp.y + 8;
        if (t3) { t3.tx = wp.x - 42; t3.ty = wp.y + 18; }
        m1.tx = wp.x - 32; m1.ty = wp.y + 42;
        m2.tx = wp.x + 4;  m2.ty = wp.y + 48;
        m3.tx = wp.x + 38; m3.ty = wp.y + 42;
        h1.tx = wp.x - 24; h1.ty = wp.y + 74;
        h2.tx = wp.x + 24; h2.ty = wp.y + 74;
        r1.tx = wp.x - 58; r1.ty = wp.y + 88;
        r2.tx = wp.x;      r2.ty = wp.y + 98;
        r3.tx = wp.x + 58; r3.ty = wp.y + 88;
      } else {
        const bossTank = (boss.tankSwapped && t3) ? t3 : mt;
        const scoutTank = (boss.tankSwapped && t3) ? mt : (t3 || mt);
        const tr = gs && gs.treeAnchor;
        const inA = tr ? Math.atan2(CY - tr.y, CX - tr.x) : Math.PI / 2;
        const latA = inA + (tr && tr.x < CX ? -Math.PI / 2 : Math.PI / 2);
        // 1) Boss Tank presses his BACK right against the Shore Tree Trunk to block Mournful Blow knockback!
        if (tr) {
          bossTank.tx = tr.x + Math.cos(inA) * 28;
          bossTank.ty = tr.y + Math.sin(inA) * 22;
        } else {
          bossTank.tx = boss.x - 16; bossTank.ty = boss.y + 50;
        }
        // 2) Off-Tank holds permanent 120W Mist Lurker cleanly separated (~235px) from Boss while staying right inside Healer 1's range!
        if (g.mistLurker) {
          const mlx = g.mistLurker.tx || g.mistLurker.x;
          const mly = g.mistLurker.ty || g.mistLurker.y;
          const mlSign = mlx > boss.x ? 1 : -1;
          ot.tx = mlx + mlSign * 38;
          ot.ty = mly;
          // Healer 1 bridges neatly halfway between Boss Tank (Tree) & Off-Tank (120W Lurker) so BOTH stay safely within heal range!
          h1.tx = (boss.x + mlx) * 0.5;
          h1.ty = (boss.y + mly) * 0.5 + (tr && tr.y < CY ? 64 : -64);
        } else {
          h1.tx = boss.x + Math.cos(latA) * 76 + Math.cos(inA) * 58;
          h1.ty = boss.y + Math.sin(latA) * 54 + Math.sin(inA) * 44;
        }

        const mh = g.adds.find((a) => !a.tauntedBy) || g.adds[0];
        if (mh) {
          if (!mh.tauntedBy) {
            // 3T rushes right to the newly spawned Mist Horror near Boss to taunt it!
            scoutTank.tx = mh.x; scoutTank.ty = mh.y;
          } else {
            // Once all Horrors are taunted, 3T pulls them cleanly AWAY from Boss (>30 yds) to stop green AOE healing!
            scoutTank.tx = mh.pullAwayX; scoutTank.ty = mh.pullAwayY;
          }
          const fx = mh.hiddenInFog ? mh.x : (mh.tauntedBy ? (mh.x * 0.55 + mh.pullAwayX * 0.45) : mh.x);
          const fy = mh.hiddenInFog ? mh.y : (mh.tauntedBy ? (mh.y * 0.55 + mh.pullAwayY * 0.45) : mh.y);
          m1.tx = fx - 26; m1.ty = fy + 28;
          m2.tx = fx + 12; m2.ty = fy + 34;
          m3.tx = fx + 36; m3.ty = fy + 10;
          h2.tx = fx - 44; h2.ty = fy - 36;
          r1.tx = fx - 64; r1.ty = fy + 46;
          r2.tx = fx + 64; r2.ty = fy + 46;
          r3.tx = fx + 48; r3.ty = fy - 32;
        } else {
          // Scout Tank stands ready beside Boss Tank at the Tree Trunk to insta-taunt after Mournful Blow!
          scoutTank.tx = tr ? (tr.x + Math.cos(inA) * 44 - Math.cos(latA) * 26) : (boss.x + 28);
          scoutTank.ty = tr ? (tr.y + Math.sin(inA) * 34 - Math.sin(latA) * 20) : (boss.y + 48);
          m1.tx = boss.x + Math.cos(inA) * 54 - Math.cos(latA) * 24; m1.ty = boss.y + Math.sin(inA) * 42 - Math.sin(latA) * 18;
          m2.tx = boss.x + Math.cos(inA) * 62;                       m2.ty = boss.y + Math.sin(inA) * 48;
          m3.tx = boss.x + Math.cos(inA) * 54 + Math.cos(latA) * 24; m3.ty = boss.y + Math.sin(inA) * 42 + Math.sin(latA) * 18;
          h2.tx = boss.x + Math.cos(inA) * 96 - Math.cos(latA) * 32; h2.ty = boss.y + Math.sin(inA) * 72 - Math.sin(latA) * 24;
          r1.tx = boss.x + Math.cos(inA) * 126 - Math.cos(latA) * 55; r1.ty = boss.y + Math.sin(inA) * 92 - Math.sin(latA) * 40;
          r2.tx = boss.x + Math.cos(inA) * 136;                       r2.ty = boss.y + Math.sin(inA) * 100;
          r3.tx = boss.x + Math.cos(inA) * 126 + Math.cos(latA) * 55; r3.ty = boss.y + Math.sin(inA) * 92 + Math.sin(latA) * 40;
        }
      }
    } else if (cfg.id === 'gharalis') {
      // Method 05_gharalis.jpg: Dual tanks actively kite Crocodile HEAD clockwise AWAY from all purple acid pools
      // so Tanks & Melee ALWAYS fight on clean stone floor with purple pools left behind the tail!
      if (!g.ghostBoss && !g.ghostFleeing) {
        const isAcidNear = (ang) => {
          const bx = CX + Math.cos(ang) * 248;
          const by = CY + Math.sin(ang) * 134;
          const tnx = -Math.sin(ang) * 248, tny = Math.cos(ang) * 134;
          const tna = Math.atan2(tny, tnx);
          // Check Boss body, Tank front-head spot, and Melee inner-flank spot against ALL acid telegraphs & purple pools!
          const checkPts = [
            [bx, by, 72],
            [bx + Math.cos(tna) * 68, by + Math.sin(tna) * 46, 52],
            [bx - Math.cos(ang) * 58, by - Math.sin(ang) * 38, 52]
          ];
          for (const h of g.hazards) {
            if (h.kind !== 'acid_telegraph' && h.kind !== 'mushroom_patch') continue;
            for (const [px, py, pad] of checkPts) {
              if (Math.hypot(px - h.x, py - h.y) < h.radius + pad) return true;
            }
          }
          return false;
        };
        // If any purple pool/telegraph is near Boss/Tank/Melee -> Tank rapidly kites clockwise until completely clear!
        let kiteRate = 0.06;
        if (isAcidNear(boss.gharalisAngle)) {
          kiteRate = 0.62;
        }
        boss.gharalisAngle += dt * kiteRate;
        boss.tx = CX + Math.cos(boss.gharalisAngle) * 248;
        boss.ty = CY + Math.sin(boss.gharalisAngle) * 134;
        // Clockwise tangent direction -> Crocodile's head points sideways clockwise directly at the Tank!
        const tanX = -Math.sin(boss.gharalisAngle) * 248;
        const tanY = Math.cos(boss.gharalisAngle) * 134;
        const tanA = Math.atan2(tanY, tanX);
        const outA = boss.gharalisAngle;
        tLead.tx = boss.tx + Math.cos(tanA) * 74 + Math.cos(outA) * 18;
        tLead.ty = boss.ty + Math.sin(tanA) * 50 + Math.sin(outA) * 12;
        tOff.tx  = boss.tx + Math.cos(tanA) * 54 + Math.cos(outA) * 34;
        tOff.ty  = boss.ty + Math.sin(tanA) * 36 + Math.sin(outA) * 22;
        clampToEllipse(tLead, 338, 180);
        clampToEllipse(tOff, 338, 180);
        boss.facing = Math.atan2(tLead.y - boss.y, tLead.x - boss.x);
        // 3 Melee DPS hug the CLEAN inner/front-flank side away from trailing purple pools behind the tail!
        m1.tx = boss.tx - Math.cos(outA) * 58 + Math.cos(tanA) * 14;
        m1.ty = boss.ty - Math.sin(outA) * 38 + Math.sin(tanA) * 10;
        m2.tx = boss.tx - Math.cos(outA) * 66;
        m2.ty = boss.ty - Math.sin(outA) * 44;
        m3.tx = boss.tx - Math.cos(outA) * 58 - Math.cos(tanA) * 16;
        m3.ty = boss.ty - Math.sin(outA) * 38 - Math.sin(tanA) * 10;
      } else if (g.ghostBoss) {
        // P2 Ghost Window: Hold Kathris right beside Gharalis's fallen corpse for seamless transitions!
        boss.tx = boss.x; boss.ty = boss.y;
        tLead.tx = g.ghostBoss.x - 42; tLead.ty = g.ghostBoss.y - 26;
        tOff.tx  = g.ghostBoss.x + 42; tOff.ty  = g.ghostBoss.y - 26;
        m1.tx = g.ghostBoss.x - 48; m1.ty = g.ghostBoss.y + 38;
        m2.tx = g.ghostBoss.x;      m2.ty = g.ghostBoss.y + 46;
        m3.tx = g.ghostBoss.x + 48; m3.ty = g.ghostBoss.y + 38;
      }
      h1.tx = CX - 58;  h1.ty = CY - 45;
      h2.tx = CX + 58;  h2.ty = CY + 45;
      r1.tx = CX - 135; r1.ty = CY + 55;
      r2.tx = CX + 130; r2.ty = CY - 45;
      r3.tx = CX + 135; r3.ty = CY + 78;
    } else if (cfg.id === 'kathris') {
      // Clockwise Raid Progression following the 3 sectors (Stage 0 SE -> Stage 1 6:45 -> Stage 2 8:30 -> Stage 3 10:30 NW)!
      // Raid NEVER backtracks through old pools; tanks hold north-opposite cleanly!
      const ox = boss.x, oy = boss.y;
      const ang = getKathrisClockwiseAngle(g.kathrisWaveIdx || 0);
      const tAng = ang + Math.PI; // Tanks stand opposite raid so raid always hits Boss cleanly from behind!
      const setPolar = (u, r, da) => {
        u.tx = ox + Math.cos(ang + da) * r;
        u.ty = oy + Math.sin(ang + da) * r;
      };
      tLead.tx = ox + Math.cos(tAng - 0.18) * 76; tLead.ty = oy + Math.sin(tAng - 0.18) * 62;
      tOff.tx  = ox + Math.cos(tAng + 0.22) * 76; tOff.ty  = oy + Math.sin(tAng + 0.22) * 62;
      setPolar(m1, 108, -0.22);
      setPolar(m2, 112,  0.00);
      setPolar(m3, 108,  0.22);
      setPolar(h1, 168, -0.18);
      setPolar(h2, 168,  0.18);
      setPolar(r1, 224, -0.24);
      setPolar(r2, 232,  0.00);
      setPolar(r3, 224,  0.24);
    } else if (cfg.id === 'sylvestris') {
      // Smoothly pull Stormwraith back toward its anchor after Storm Leap
      if (g.partner && g.partner.visible && g.partner.tx !== undefined) {
        const pdx = g.partner.tx - g.partner.x, pdy = g.partner.ty - g.partner.y, pd = Math.hypot(pdx, pdy);
        if (pd > 4) { g.partner.x += (pdx / pd) * 110 * dt; g.partner.y += (pdy / pd) * 110 * dt; }
      }
      if (g.partner && g.partner.mounted) {
        // P3 MOUNTED: Sylvestris rides on Stormwraith's back! Lock coordinates together, both tanks at 12 o'clock swapping on knockback!
        boss.x = g.partner.x;
        boss.y = g.partner.y;
        boss.tx = g.partner.tx;
        boss.ty = g.partner.ty;
        tLead.tx = boss.x - 18; tLead.ty = boss.y - 62;
        tOff.tx  = boss.x + 22; tOff.ty  = boss.y - 62;
        m1.tx = boss.x - 54; m1.ty = boss.y + 58;
        m2.tx = boss.x;      m2.ty = boss.y + 66;
        m3.tx = boss.x + 54; m3.ty = boss.y + 58;
      } else if (g.partner && g.partner.visible && boss.shielded) {
        // P2: Stormwraith active on right, Sylvestris shielded on left
        tLead.tx = g.partner.x - 18; tLead.ty = g.partner.y - 58;
        tOff.tx  = g.partner.x + 22; tOff.ty  = g.partner.y - 58;
        m1.tx = g.partner.x - 55; m1.ty = g.partner.y + 50;
        m2.tx = g.partner.x;      m2.ty = g.partner.y + 58;
        m3.tx = g.partner.x + 55; m3.ty = g.partner.y + 50;
      } else {
        // P1: Dual tanks back to 12 o'clock pillar; Melee left/right max range
        tLead.tx = CX - 18; tLead.ty = CY - 198;
        tOff.tx = CX + 20;  tOff.ty = CY - 198;
        m1.tx = CX - 88; m1.ty = CY - 102;
        m2.tx = CX - 65; m2.ty = CY - 72;
        m3.tx = CX + 82; m3.ty = CY - 95;
      }
      h1.tx = CX - 115; h1.ty = CY + 45;
      h2.tx = CX + 115; h2.ty = CY + 45;
      r1.tx = CX - 245; r1.ty = CY + 80;
      r2.tx = CX;       r2.ty = CY + 155;
      r3.tx = CX + 245; r3.ty = CY + 80;
    } else if (cfg.id === 'anara') {
      // Outer-ring Step-by-Step Starfall Raid Choreography:
      // 1) During P1->P2 3-Wave Moonwell AOE -> ENTIRE raid ducks underneath the top Stone Bridge!
      // 2) During P1 & P2 -> Tank holds Boss at outer edge stop (ANARA_STOPS[g.anaraStep]); Raid hugs right behind/inside Boss so everyone steps forward together on "3-2-1 走！"
      if (g.anaraCascade && g.bridge) {
        const bx = g.bridge.x, by = g.bridge.y;
        aiTeam.forEach((u, idx) => {
          u.tx = bx - 104 + (idx % 5) * 52;
          u.ty = by - 14 + Math.floor(idx / 5) * 28;
        });
      } else if (g.anaraSingularityTimer > 0) {
        // P3: Tank pulls Boss AWAY from center Black Hole to 12 o'clock outer rim; entire raid stacks around Boss burning before P3 AOE kills the raid!
        tLead.tx = CX - 22; tLead.ty = CY - 224;
        tOff.tx  = CX + 24; tOff.ty  = CY - 224;
        m1.tx = CX - 48; m1.ty = CY - 180;
        m2.tx = CX;      m2.ty = CY - 168;
        m3.tx = CX + 48; m3.ty = CY - 180;
        h1.tx = CX - 92; h1.ty = CY - 192;
        h2.tx = CX + 92; h2.ty = CY - 192;
        r1.tx = CX - 148; r1.ty = CY - 178;
        r2.tx = CX - 122; r2.ty = CY - 152;
        r3.tx = CX + 142; r3.ty = CY - 172;
      } else {
        const st = getAnaraStops()[g.anaraStep || 0] || getAnaraStops()[0];
        const outA = Math.atan2(st.by - CY, st.bx - CX);
        const tanA = outA - Math.PI / 2; // Counterclockwise tangent
        tLead.tx = st.bx + Math.cos(outA) * 24 + Math.cos(tanA) * 14;
        tLead.ty = st.by + Math.sin(outA) * 18 + Math.sin(tanA) * 12;
        tOff.tx  = st.bx + Math.cos(outA) * 24 - Math.cos(tanA) * 20;
        tOff.ty  = st.by + Math.sin(outA) * 18 - Math.sin(tanA) * 14;
        m1.tx = st.rx + Math.cos(tanA) * 22; m1.ty = st.ry + Math.sin(tanA) * 18;
        m2.tx = st.rx;                       m2.ty = st.ry;
        m3.tx = st.rx - Math.cos(tanA) * 22; m3.ty = st.ry - Math.sin(tanA) * 18;
        h1.tx = st.rx - Math.cos(outA) * 24 + Math.cos(tanA) * 20; h1.ty = st.ry - Math.sin(outA) * 18 + Math.sin(tanA) * 16;
        h2.tx = st.rx - Math.cos(outA) * 24 - Math.cos(tanA) * 20; h2.ty = st.ry - Math.sin(outA) * 18 - Math.sin(tanA) * 16;
        r1.tx = st.rx - Math.cos(outA) * 44 + Math.cos(tanA) * 24; r1.ty = st.ry - Math.sin(outA) * 32 + Math.sin(tanA) * 20;
        r2.tx = st.rx - Math.cos(outA) * 46;                       r2.ty = st.ry - Math.sin(outA) * 34;
        r3.tx = st.rx - Math.cos(outA) * 44 - Math.cos(tanA) * 24; r3.ty = st.ry - Math.sin(outA) * 32 - Math.sin(tanA) * 20;
        if (g.anaraTankFire && g.anaraTankFire.tank) {
          const ft = g.anaraTankFire.tank;
          const runA = Math.atan2(ft.y - st.ry, ft.x - st.rx) || outA;
          ft.tx = st.bx + Math.cos(runA) * 185;
          ft.ty = st.by + Math.sin(runA) * 125;
        }
      }
    } else if (cfg.id === 'minderel') {
      // #9 Elder Minderel Twin-Lake Sanctuary 3-Tank P1/P2 Choreography:
      // Center Sanctuary: NPC White Bear (CX, CY+24) + Shielded Boss Elder Minderel (CX, CY-34)!
      // Left & Right Lake Islands: High-HP Moon Riders at (CX-285, CY) & (CX+285, CY)!
      const inP1 = !!(g.whiteBear && g.whiteBear.active);
      const clawBears = g.adds.filter((a) => a.type === 'claw_druid' && a.hp > 0);
      if (inP1) {
        const rL = g.adds.find((a) => a.type === 'moon_rider' && a.side === 'left' && a.hp > 0);
        const rR = g.adds.find((a) => a.type === 'moon_rider' && a.side === 'right' && a.hp > 0);
        // Tanks mildly kite their Moon Rider along the outer snow flank during 50% Lunar Rage to reduce damage & give raid clean uptime on the OTHER Rider!
        if (rL && (rL.rageCast > 0 || rL.rageTimer > 0)) {
          const kaL = g.elapsed * 1.15;
          mt.tx = CX - 325 + Math.cos(kaL) * 86;
          mt.ty = CY - 45 + Math.sin(kaL) * 95;
          const dl = Math.hypot(mt.tx - rL.x, mt.ty - rL.y);
          if (dl < 132) {
            const al = Math.atan2(mt.ty - rL.y, mt.tx - rL.x) || -Math.PI * 0.75;
            mt.tx = rL.x + Math.cos(al) * 140;
            mt.ty = rL.y + Math.sin(al) * 140;
          }
          if (Math.floor(g.elapsed * 2) !== Math.floor((g.elapsed - dt) * 2)) {
            g.beams.push({ fromX: mt.x, fromY: mt.y, toX: rL.x, toY: rL.y, color: '#7dd3fc', life: 0.35 });
          }
        } else {
          mt.tx = rL ? rL.x - 32 : CX - 68; mt.ty = rL ? rL.y : CY - 62;
        }
        if (rR && (rR.rageCast > 0 || rR.rageTimer > 0)) {
          const kaR = -g.elapsed * 1.15;
          ot.tx = CX + 325 + Math.cos(kaR) * 86;
          ot.ty = CY - 45 + Math.sin(kaR) * 95;
          const dr = Math.hypot(ot.tx - rR.x, ot.ty - rR.y);
          if (dr < 132) {
            const ar = Math.atan2(ot.ty - rR.y, ot.tx - rR.x) || -Math.PI * 0.25;
            ot.tx = rR.x + Math.cos(ar) * 140;
            ot.ty = rR.y + Math.sin(ar) * 140;
          }
          if (Math.floor(g.elapsed * 2) !== Math.floor((g.elapsed - dt) * 2)) {
            g.beams.push({ fromX: ot.x, fromY: ot.y, toX: rR.x, toY: rR.y, color: '#7dd3fc', life: 0.35 });
          }
        } else {
          ot.tx = rR ? rR.x + 32 : CX + 68; ot.ty = rR ? rR.y : CY - 62;
        }
        if (t3) {
          if (clawBears.length > 0) {
            const ka = g.elapsed * 0.68;
            t3.tx = CX + Math.cos(ka) * 445;
            t3.ty = CY + Math.sin(ka) * 218;
          } else {
            t3.tx = CX; t3.ty = CY - 56;
          }
        }
        // Both Healers stand in front of the bound White Bear up north (CX, CY-196) pumping green heal beams!
        h1.tx = CX - 64; h1.ty = CY - 118;
        h2.tx = CX + 64; h2.ty = CY - 118;
        // Melee burn the non-raging Rider first; the instant she hits 50% Lunar Rage, immediately swap to the OTHER Rider (or trash)!
        const meleeTgt = (rL && !(rL.rageCast > 0 || rL.rageTimer > 0)) ? rL
          : (rR && !(rR.rageCast > 0 || rR.rageTimer > 0)) ? rR
          : g.adds.find((a) => (a.type === 'raptor' || a.type === 'archer') && a.hp > 0) || null;
        if (meleeTgt) {
          const sideIn = meleeTgt.side === 'left' ? 1 : -1;
          m1.tx = meleeTgt.x + sideIn * 44; m1.ty = meleeTgt.y - 22;
          m2.tx = meleeTgt.x + sideIn * 50; m2.ty = meleeTgt.y + 4;
          m3.tx = meleeTgt.x + sideIn * 40; m3.ty = meleeTgt.y + 30;
        } else {
          m1.tx = CX - 48; m1.ty = CY + 8;
          m2.tx = CX;      m2.ty = CY - 4;
          m3.tx = CX + 48; m3.ty = CY + 8;
        }
        r1.tx = CX - 115; r1.ty = CY + 148;
        r2.tx = CX;       r2.ty = CY + 168;
        r3.tx = CX + 115; r3.ty = CY + 148;
      } else {
        // P2: White Bear hits 100% -> Boss Elder Minderel activates RIGHT IN CENTER! MT/OT swap-tank center, T3 kites Bears outside lakes!
        tLead.tx = boss.x - 18; tLead.ty = boss.y - 54;
        tOff.tx  = boss.x + 24; tOff.ty  = boss.y - 52;
        if (t3) {
          if (clawBears.length > 0) {
            const ka = g.elapsed * 0.68;
            t3.tx = CX + Math.cos(ka) * 415;
            t3.ty = CY + Math.sin(ka) * 205;
          } else {
            t3.tx = CX + 95; t3.ty = CY - 95;
          }
        }
        m1.tx = boss.x - 42; m1.ty = boss.y + 46;
        m2.tx = boss.x;      m2.ty = boss.y + 56;
        m3.tx = boss.x + 42; m3.ty = boss.y + 46;
        h1.tx = CX - 78;  h1.ty = CY + 115;
        h2.tx = CX + 78;  h2.ty = CY + 115;
        r1.tx = CX - 135; r1.ty = CY + 148;
        r2.tx = CX;       r2.ty = CY + 168;
        r3.tx = CX + 135; r3.ty = CY + 148;
      }
    } else if (cfg.id === 'stillwind') {
      if (g.icePatches.length > 0 && (g.windTimer > 0 || (boss.cast && boss.cast.name.includes('呼嚎')))) {
        const ip = g.icePatches[0];
        aiTeam.forEach((u, idx) => {
          const a = (idx / aiTeam.length) * Math.PI * 2;
          const rad = idx < 2 ? 18 : 42;
          u.tx = ip.x + Math.cos(a) * rad;
          u.ty = ip.y + Math.sin(a) * rad;
        });
      } else {
        // Stay close to Stillwind in Fire Mode so dodging 4s Multi-Shot cone is easy!
        tLead.tx = boss.x - 16; tLead.ty = boss.y - 62;
        tOff.tx = boss.x + 22;  tOff.ty = boss.y - 58;
        m1.tx = boss.x - 42; m1.ty = boss.y + 42;
        m2.tx = boss.x;      m2.ty = boss.y + 52;
        m3.tx = boss.x + 42; m3.ty = boss.y + 42;
        h1.tx = boss.x - 68; h1.ty = boss.y + 72;
        h2.tx = boss.x + 68; h2.ty = boss.y + 72;
        r1.tx = boss.x - 95; r1.ty = boss.y + 38;
        r2.tx = boss.x;      r2.ty = boss.y + 92;
        r3.tx = boss.x + 95; r3.ty = boss.y + 38;
      }
    } else if (cfg.id === 'council') {
      // Exact Jampanos OXM 4-Corner Council + 3 RANGED KITER/CONTROL TANKS + East->North Hurricane Rotation!
      const sand = g.councilNodes[2];
      const hurricaneRot = g.councilHurricaneTimer > 0;
      const sandTargetX = hurricaneRot ? CX + 120 + Math.sin(g.elapsed * 0.8) * 32 : CX + 265 + Math.sin(g.elapsed * 0.7) * 26;
      const sandTargetY = hurricaneRot ? CY - 175 + Math.cos(g.elapsed * 0.8) * 18 : CY - 55 + Math.cos(g.elapsed * 0.7) * 24;
      if (snap) { sand.x = sandTargetX; sand.y = sandTargetY; }
      else {
        const sdx = sandTargetX - sand.x, sdy = sandTargetY - sand.y, sd = Math.hypot(sdx, sdy);
        if (sd > 3) { sand.x += (sdx / sd) * Math.min(sd, 125 * dt); sand.y += (sdy / sd) * Math.min(sd, 125 * dt); }
      }
      // 1) OT: Ranged Kiter Tank kiting East->North Sendariel + Treants at ~105px range with Frost CC beams!
      ot.tx = sand.x - (hurricaneRot ? 95 : 85);
      ot.ty = sand.y - (hurricaneRot ? 18 : 72);
      if (!snap && Math.floor(g.elapsed * 2) !== Math.floor((g.elapsed - dt) * 2)) {
        g.beams.push({ fromX: ot.x, fromY: ot.y, toX: sand.x, toY: sand.y, color: '#7dd3fc', life: 0.35 });
      }
      // 2) MT: Ranged Control Tank holding SE Berin behind SE pillar (breaks Empowered Roar LoS!) & SW Maev kick watch!
      mt.tx = CX + 105 + Math.sin(g.elapsed * 0.8) * 18;
      mt.ty = CY + 128 + Math.cos(g.elapsed * 0.8) * 14;
      // 3) T3: Ranged Spell Tank holding NW Lady Starsong outside 20-yd aura!
      if (t3) {
        t3.tx = CX - 155 + Math.sin(g.elapsed * 0.7) * 18;
        t3.ty = CY - 135 + Math.cos(g.elapsed * 0.7) * 16;
      }
      // Melee follow Sendariel (East -> counterclockwise North during Hurricane!)
      m1.tx = sand.x - 56; m1.ty = sand.y + 34;
      m2.tx = sand.x - 16; m2.ty = sand.y + 52;
      m3.tx = sand.x - 62; m3.ty = sand.y - 20;
      // 2 Healers + 3 Ranged anchored on central Star Dais in range of all 4 corners!
      h1.tx = CX - 38; h1.ty = CY + 16;
      h2.tx = CX + 38; h2.ty = CY + 16;
      r1.tx = CX - 75; r1.ty = CY - 24;
      r2.tx = CX - 8;  r2.ty = CY + 62;
      r3.tx = CX + 58; r3.ty = CY - 34;
    } else if (cfg.id === 'nythus') {
      // Jampanos Video #12: 2T on outer right rim facing boss away; ALL 3 Ranged spread widely on left/bottom outer stone circle; 3M + 2H tight stack behind flank for Crushing Brambles!
      tLead.tx = CX + 225; tLead.ty = CY - 102;
      tOff.tx  = CX + 265; tOff.ty  = CY - 84;
      m1.tx = CX + 168; m1.ty = CY + 48;
      m2.tx = CX + 205; m2.ty = CY + 62;
      m3.tx = CX + 242; m3.ty = CY + 48;
      h1.tx = CX + 178; h1.ty = CY + 96;
      h2.tx = CX + 232; h2.ty = CY + 96;
      // 3 Ranged widely spread on left/south outer stone circle soaking Emerald Lightning safely!
      r1.tx = CX - 295; r1.ty = CY - 75;
      r2.tx = CX - 345; r2.ty = CY + 48;
      r3.tx = CX - 195; r3.ty = CY + 150;
    } else if (cfg.id === 'wild_king') {
      if (boss.subSprite === 'lizard' || boss.subSprite === 'wild') {
        // Isolated north MT (+ Grounding Totem) for Chain Lightning; OT & T3 standby off-angle; 3M + 3R + 2H wide spread lower semicircle (stay away from outer edge for Wild Spirits!)
        mt.tx = CX; mt.ty = CY - 195;
        ot.tx = boss.tankSwapped ? CX : CX + 165; ot.ty = boss.tankSwapped ? CY - 195 : CY - 165;
        if (t3) { t3.tx = CX - 165; t3.ty = CY - 165; }
        m1.tx = CX - 145; m1.ty = CY + 78;
        m2.tx = CX;       m2.ty = CY + 88;
        m3.tx = CX + 145; m3.ty = CY + 78;
        h1.tx = CX - 85;  h1.ty = CY + 135;
        h2.tx = CX + 85;  h2.ty = CY + 135;
        r1.tx = CX - 220; r1.ty = CY + 105;
        r2.tx = CX;       r2.ty = CY + 155;
        r3.tx = CX + 220; r3.ty = CY + 105;
      } else if (boss.subSprite === 'spider' || boss.subSprite === 'raven') {
        // Tight stack behind center Boss for Raven Fear Dispel & Spider Silken Tomb cleave!
        tLead.tx = CX - 22; tLead.ty = CY - 115;
        tOff.tx  = CX + 22; tOff.ty  = CY - 115;
        if (t3) { t3.tx = CX; t3.ty = CY - 135; }
        m1.tx = CX - 32; m1.ty = CY + 62;
        m2.tx = CX;      m2.ty = CY + 68;
        m3.tx = CX + 32; m3.ty = CY + 62;
        h1.tx = CX - 38; h1.ty = CY + 96;
        h2.tx = CX + 38; h2.ty = CY + 96;
        r1.tx = CX - 56; r1.ty = CY + 124;
        r2.tx = CX;      r2.ty = CY + 128;
        if (r3) { r3.tx = CX + 56; r3.ty = CY + 124; }
      }
    } else if (cfg.id === 'onyxia') {
      // 40-Man Onyxia's Lair Authentic Raid Formation!
      const nonTanks = aiTeam.filter((u) => u.role !== 'tank');
      if (g.onyxiaAir) {
        // P2 Air Phase: All 40 players spread cleanly across the cavern ellipse for 8-yd Fireball safety!
        mt.tx = CX - 140; mt.ty = CY - 95;
        ot.tx = CX + 140; ot.ty = CY - 95;
        if (t3) { t3.tx = CX; t3.ty = CY - 135; }
        nonTanks.forEach((u, idx) => {
          const ring = idx % 2;
          const a = (idx / Math.max(1, nonTanks.length)) * Math.PI * 2 + 0.25;
          const rx = ring === 0 ? 310 : 195;
          const ry = ring === 0 ? 175 : 108;
          u.tx = CX + Math.cos(a) * rx;
          u.ty = CY + Math.sin(a) * ry;
        });
      } else {
        // P1 & P3 Ground Phase: Tanks pin head at 12 o'clock North Wall; entire 40-man raid splits cleanly onto LEFT & RIGHT flanks (zero head/tail, away from outer egg caves!)
        tLead.tx = CX;      tLead.ty = CY - 210;
        tOff.tx  = CX - 38; tOff.ty  = CY - 195;
        if (t3) { t3.tx = CX + 38; t3.ty = CY - 195; }
        const melees = nonTanks.filter((u) => u.subRole === 'melee');
        const casters = nonTanks.filter((u) => u.subRole !== 'melee');
        melees.forEach((u, idx) => {
          const side = idx % 2 === 0 ? -1 : 1;
          const slot = Math.floor(idx / 2);
          u.tx = boss.x + side * (86 + (slot % 3) * 26);
          u.ty = boss.y - 18 + Math.floor(slot / 3) * 30 + (slot % 3) * 14;
        });
        casters.forEach((u, idx) => {
          const side = idx % 2 === 0 ? -1 : 1;
          const slot = Math.floor(idx / 2);
          const col = slot % 4;
          const row = Math.floor(slot / 4);
          u.tx = CX + side * (170 + col * 38);
          u.ty = CY - 45 + row * 48 + (col % 2) * 16;
        });
      }
    }

    // Position extra 20-man / 40-man raid members cleanly around their role anchors (for non-Onyxia bosses)
    if (cfg.id !== 'onyxia') {
      for (const u of aiTeam) {
        if (!u.isExtraMember) continue;
        const anc = g.squad[u.anchorIdx] || m1;
        if (anc) {
          u.tx = anc.tx + u.offX;
          u.ty = anc.ty + u.offY;
        }
      }
    }

    // Onyxia Deep Breath: All 39 AI teammates sprint perpendicular out of the diagonal flame corridor!
    if (cfg.id === 'onyxia' && g.onyxiaBreath) {
      const ob = g.onyxiaBreath;
      const dx = ob.ex - ob.sx, dy = ob.ey - ob.sy;
      const len = Math.hypot(dx, dy) || 1;
      const nx = -dy / len, ny = dx / len; // Unit normal perpendicular to breath corridor
      for (const u of aiTeam) {
        const signedDist = (u.tx - ob.sx) * nx + (u.ty - ob.sy) * ny;
        const safeMargin = ob.width / 2 + 52;
        if (Math.abs(signedDist) < safeMargin) {
          const pushSign = signedDist >= 0 ? 1 : -1;
          const pushAmt = safeMargin - Math.abs(signedDist) + 28;
          u.tx += nx * pushSign * pushAmt;
          u.ty += ny * pushSign * pushAmt;
        }
      }
    }

    // --- ACTIVE EVERY-ROUND MECHANIC REACTION LAYER (All 10 AI Teammates!) ---
    const kathrisWaves = getKathrisWaves();

    for (const u of aiTeam) {
      // 1. Active Debuff Choreography (Wash Water / Soul Rip / Edge Dispel / Spread Bomb)
      const washDeb = u.debuffs.find((d) => d.kind === 'wash_water');
      const soulDeb = u.debuffs.find((d) => d.kind === 'soul_rip');
      const edgeDeb = u.debuffs.find((d) => d.kind === 'edge_dispel');
      const bombDeb = u.debuffs.find((d) => d.kind === 'spread_bomb');

      if (washDeb && cfg.hasWaterRim && g.waterBoilTimer <= 0) {
        // Sprint radially outward into the outer green water rim to cleanse Reeking Miasma!
        const a = Math.atan2(u.y - CY, u.x - CX) || u.seed;
        u.tx = CX + Math.cos(a) * 435;
        u.ty = CY + Math.sin(a) * 235;
      } else if (soulDeb) {
        // #6 Kathris: Sprint immediately into THIS wave's clock sector (6 -> 7:30 -> 9 o'clock),
        // tightly bunched for instant AoE cleave while slightly offset so circles never stack-explode!
        const wave = kathrisWaves[soulDeb.waveIdx || 0] || kathrisWaves[0];
        const sl = wave.slots[(soulDeb.slotIdx || 1) % wave.slots.length];
        u.tx = sl.x; u.ty = sl.y;
        const dp = Math.hypot(u.tx - g.squad[0].x, u.ty - g.squad[0].y);
        if (dp < 64) {
          const pa = Math.atan2(u.ty - g.squad[0].y, u.tx - g.squad[0].x) || u.seed;
          u.tx = g.squad[0].x + Math.cos(pa) * 70;
          u.ty = g.squad[0].y + Math.sin(pa) * 58;
        }
      } else if (cfg.id === 'kathris' && g.kathrisPreMove && u.role !== 'tank') {
        // Pre-position early toward upcoming clock sector before soul_rip hits!
        const pw = kathrisWaves[g.kathrisWaveIdx || 0] || kathrisWaves[0];
        u.tx = (u.tx + pw.cx) * 0.5;
        u.ty = (u.ty + pw.cy) * 0.5;
      } else if (edgeDeb) {
        if (edgeDeb.methodSide === 'left') {
          u.tx = CX - 325 - (u.seed % 3) * 24;
          u.ty = CY - 45 + (u.seed % 4) * 32;
        } else if (cfg.id === 'anara' && edgeDeb.onBridgeDrop && g.bridge) {
          // P2 Black Hole -> ALL marked players spread generously across the wide 6 o'clock Stone Bridge!
          u.tx = g.bridge.x + ((u.seed % 3) - 1) * 92;
          u.ty = g.bridge.y + ((u.seed % 2) - 0.5) * 22;
        } else if (cfg.id === 'anara') {
          // P1 Moon Mark -> Retreat behind raid to outer arena edge before healer dispels Star Water!
          const st = getAnaraStops()[g.anaraStep || 0] || getAnaraStops()[0];
          u.tx = st.retX + ((u.seed % 3) - 1) * 28;
          u.ty = st.retY + ((u.seed % 2) - 0.5) * 22;
        } else {
          const a = Math.atan2(u.y - CY, u.x - CX) || u.seed;
          u.tx = CX + Math.cos(a) * (ARX * 0.86);
          u.ty = CY + Math.sin(a) * (ARY * 0.86);
        }
      } else if (bombDeb) {
        if (cfg.id === 'bandalar') {
          const goLeft = u.id === 'melee1' || u.id === 'melee2' || u.id === 'ranged1';
          u.tx = goLeft ? CX - 195 : CX + 195;
          u.ty = CY - 105;
        } else {
          const a = Math.atan2(u.y - CY, u.x - CX) || u.seed;
          u.tx = CX + Math.cos(a) * (ARX * 0.85);
          u.ty = CY + Math.sin(a) * (ARY * 0.85);
        }
        // Yield space to player so AI never runs onto player during spread!
        const dp = Math.hypot(u.tx - g.squad[0].x, u.ty - g.squad[0].y);
        if (dp < 92) {
          const pa = Math.atan2(u.ty - g.squad[0].y, u.tx - g.squad[0].x) || u.seed;
          u.tx = g.squad[0].x + Math.cos(pa) * 102;
          u.ty = g.squad[0].y + Math.sin(pa) * 102;
        }
      }

      // 2. Singularity Outward Guard (#8 Anara P3: Raid burns Boss pulled to 12 o'clock outer rim away from center Black Hole!)
      if (g.anaraSingularityTimer > 0) {
        const dbh = Math.hypot(u.tx - CX, u.ty - CY);
        if (dbh < 115) {
          const a = Math.atan2(u.ty - CY, u.tx - CX) || -Math.PI / 2;
          u.tx = CX + Math.cos(a) * 145;
          u.ty = CY + Math.sin(a) * 145;
        }
      }

      // 3. Starsong Pillar LoS (#11 Council — main-group AI duck directly behind Pillars, OT & T3 hold Sandarian/Starsong!)
      if (boss.cast && boss.cast.losFrom && g.pillars.length > 0 && u.id !== 'offtank' && u.id !== 'tank3') {
        const src = boss.cast.losFrom;
        const pil = g.pillars[u.seed > 6 ? 1 : 0] || g.pillars[0];
        const pa = Math.atan2(pil.y - src.y, pil.x - src.x);
        u.tx = pil.x + Math.cos(pa) * (pil.r + 32) + ((u.seed % 3) - 1) * 14;
        u.ty = pil.y + Math.sin(pa) * (pil.r + 32) + ((u.seed % 2) - 0.5) * 14;
      }

      // 4. Active Cast Evasion: Frontal Cone, Boulder Line, Danger Ring (Gruesome Wail / Savage Slam / Tank Chain Lightning)
      if (boss.cast && !snap) {
        if (boss.cast.cone && u.role !== 'tank') {
          const dx = u.tx - boss.x, dy = u.ty - boss.y, d = Math.hypot(dx, dy);
          if (d < boss.cast.cone.radius + 22) {
            let diff = Math.atan2(dy, dx) - boss.facing;
            while (diff > Math.PI) diff -= Math.PI * 2;
            while (diff < -Math.PI) diff += Math.PI * 2;
            if (Math.abs(diff) <= boss.cast.cone.angle / 2 + 0.22) {
              const side = diff >= 0 ? 1 : -1;
              const safeA = boss.facing + side * (boss.cast.cone.angle / 2 + 0.65);
              u.tx = boss.x + Math.cos(safeA) * Math.max(82, d);
              u.ty = boss.y + Math.sin(safeA) * Math.max(82, d);
            }
          }
        }
        if (boss.cast.line) {
          const ang = boss.cast.line.angle;
          const vx = Math.cos(ang), vy = Math.sin(ang);
          const rx = u.tx - boss.x, ry = u.ty - boss.y;
          const along = rx * vx + ry * vy;
          const perp = rx * (-vy) + ry * vx;
          if (along > -15 && Math.abs(perp) < boss.cast.line.width / 2 + 32) {
            const push = (perp >= 0 ? 1 : -1) * (boss.cast.line.width / 2 + 54 - Math.abs(perp));
            u.tx += (-vy) * push;
            u.ty += vx * push;
          }
        }
        if (boss.cast.ring && !(boss.cast.name.includes('闪电链') && u.id === 'tank')) {
          const rg = boss.cast.ring;
          const dx = u.tx - rg.x, dy = u.ty - rg.y, d = Math.hypot(dx, dy);
          if (d < rg.radius + 26) {
            const a = Math.atan2(dy, dx) || u.seed;
            u.tx = rg.x + Math.cos(a) * (rg.radius + 40);
            u.ty = rg.y + Math.sin(a) * (rg.radius + 40);
          }
        }
      }

      // 5. Real-Time Hazard & Telegraph Circle Evasion (Starfall, Rain of Arrows, Storm Leap, Chaotic Attack, Acid Pools, Mushrooms, Black Holes, Cyclones, Radial Orbs!)
      if (!snap) {
        for (const h of g.hazards) {
          // Don't dodge away from a P1 Collapsing Star if carrying Anara P2 Umbral Mark meant to eat it!
          if (h.isCollapsingStar && edgeDeb && edgeDeb.isBlackHole) continue;
          if (h.kind === 'radial_orb') {
            const dx = u.tx - h.x, dy = u.ty - h.y, hd = Math.hypot(dx, dy);
            if (hd < h.radius + 46) {
              // Sidestep perpendicular to the outgoing orb's trajectory!
              const side = (u.seed % 2 === 0) ? 1 : -1;
              const spdLen = Math.hypot(h.vx || 1, h.vy || 0) || 1;
              const px = -(h.vy / spdLen) * side, py = (h.vx / spdLen) * side;
              u.tx += px * 42;
              u.ty += py * 42;
            }
            continue;
          }
          const safeR = h.radius + (h.kind === 'black_hole' ? 42 : 24);
          const hd = Math.hypot(u.tx - h.x, u.ty - h.y);
          if (hd < safeR) {
            let ha;
            if (cfg.id === 'anara' && h.isStarfall) {
              // Step cleanly clockwise out of Boss-centered Starfall toward the next outer-ring stop!
              ha = Math.atan2(u.y - CY, u.x - CX) + Math.PI * 0.45;
            } else {
              ha = Math.atan2(u.ty - h.y, u.tx - h.x);
              if (hd < 2) ha = u.seed * 1.7;
            }
            u.tx = h.x + Math.cos(ha) * (safeR + 18);
            u.ty = h.y + Math.sin(ha) * (safeR + 18);
          }
        }

        // Universal Tank Add-Intercept & Gather Choreography:
        // Whenever ANY Boss spawns adds, the designated Add Tank sprints out to pick up & gather them for DPS!
        const addTank = getDesignatedAddTank();
        if (g.adds.length > 0 && addTank && u === addTank && cfg.id !== 'gloomlurker' && cfg.id !== 'council') {
          const tankable = g.adds.find((a) => !a.zeroTouch && a.type !== 'silken_tomb' && a.type !== 'bramble' && a.type !== 'moon_rider');
          const clawAdd = g.adds.find((a) => a.type === 'claw_druid');
          const trapAdd = g.adds.find((a) => a.type === 'silken_tomb' || a.type === 'bramble');
          if (tankable) {
            const untaunted = g.adds.find((a) => !a.zeroTouch && a.type !== 'silken_tomb' && a.type !== 'bramble' && a.type !== 'moon_rider' && !a.tauntedBy);
            if (untaunted) {
              // Sprint out to intercept & taunt newly spawned add!
              u.tx = untaunted.x; u.ty = untaunted.y;
              if (Math.hypot(u.x - untaunted.x, u.y - untaunted.y) < 105) {
                untaunted.tauntedBy = u;
                g.beams.push({ fromX: u.x, fromY: u.y, toX: untaunted.x, toY: untaunted.y, color: '#60a5fa', life: 0.45 });
                addFloat(untaunted.x, untaunted.y - 16, '🛡️ 坦克接怪聚怪!', '#60a5fa', 14);
                say(u, `我已接稳【${untaunted.name}】拉来聚怪，DPS快A掉!`, 3.4);
              }
            } else if (tankable.type === 'soul_mirror') {
              // Kathris: intercept & hold position right in front of ghosts for Paladin Holy Wrath AoE stun!
              u.tx = tankable.x; u.ty = tankable.y - 26;
            } else {
              // Pull gathered add(s) cleanly toward Boss/DPS cleave anchor!
              u.tx = cfg.id === 'minderel' ? CX + 115 : boss.x + 54;
              u.ty = cfg.id === 'minderel' ? CY - 35 : boss.y + 38;
            }
          } else if (clawAdd) {
            // Minderel Claw Druid (zeroTouch): Kite Tank smoothly kites it along the outer ring with frost taunt beams!
            if (Math.floor(g.elapsed * 2) !== Math.floor((g.elapsed - dt) * 2)) {
              g.beams.push({ fromX: u.x, fromY: u.y, toX: clawAdd.x, toY: clawAdd.y, color: '#7dd3fc', life: 0.35 });
            }
          } else if (trapAdd) {
            // Bramble / Silken Tomb: Off-tank steps beside trapped unit to help DPS cleave & free them!
            u.tx = trapAdd.x + 34; u.ty = trapAdd.y;
          }
        }
        // #9 Minderel: Melee & non-tank AI immediately stay outside any Moon Rider's 50% 【月神之怒】cast/aura!
        if (cfg.id === 'minderel' && u.role !== 'tank') {
          for (const ad of g.adds) {
            if (ad.type === 'moon_rider' && (ad.rageCast > 0 || ad.rageTimer > 0)) {
              const rd = Math.hypot(u.tx - ad.x, u.ty - ad.y);
              if (rd < (ad.rageRadius || 115) + 24) {
                const ra = Math.atan2(u.ty - ad.y, u.tx - ad.x) || 0.5;
                u.tx = ad.x + Math.cos(ra) * ((ad.rageRadius || 115) + 36);
                u.ty = ad.y + Math.sin(ra) * ((ad.rageRadius || 115) + 36);
              }
            }
          }
        }

        // Stay outside Kathris Fear Ring & Sandarian 40-yd Hurricane & Zero-Touch Wild Spirits/Claw Druid!
        if (cfg.hasFearRing && u.role !== 'tank') {
          const fd = Math.hypot(u.tx - boss.x, u.ty - boss.y);
          if (fd < cfg.hasFearRing + 18) {
            const fa = Math.atan2(u.ty - boss.y, u.tx - boss.x) || u.seed;
            u.tx = boss.x + Math.cos(fa) * (cfg.hasFearRing + 26);
            u.ty = boss.y + Math.sin(fa) * (cfg.hasFearRing + 26);
          }
        }
        if (g.councilHurricaneTimer > 0) {
          const hs = g.councilHurricaneSpot || (g.councilNodes[2] ? { x: g.councilNodes[2].x, y: g.councilNodes[2].y, r: 135 } : null);
          if (hs && Math.hypot(u.tx - hs.x, u.ty - hs.y) < hs.r + 22) {
            const ha = Math.atan2(u.ty - hs.y, u.tx - hs.x);
            u.tx = hs.x + Math.cos(ha) * (hs.r + 36);
            u.ty = hs.y + Math.sin(ha) * (hs.r + 36);
          }
        }
        for (const ad of g.adds) {
          if (ad.type === 'wild_spirit' && ad.fixateTarget === u) {
            // AI fixated by Wild Spirit kites it across the opposite side of center Boss for melee cleave while staying far from the spirit!
            const fromSpiritToBoss = Math.atan2(boss.y - ad.y, boss.x - ad.x);
            u.tx = boss.x + Math.cos(fromSpiritToBoss) * 145;
            u.ty = boss.y + Math.sin(fromSpiritToBoss) * 105;
          }
          if (ad.zeroTouch && Math.hypot(u.tx - ad.x, u.ty - ad.y) < 88) {
            const ka = Math.atan2(u.ty - ad.y, u.tx - ad.x) || u.seed;
            u.tx = ad.x + Math.cos(ka) * 112;
            u.ty = ad.y + Math.sin(ka) * 112;
          }
        }
      }

      // Move smoothly toward computed optimal target!
      if (snap) {
        u.x = u.tx; u.y = u.ty;
      } else {
        const dx = u.tx - u.x, dy = u.ty - u.y, d = Math.hypot(dx, dy);
        const addTankNow = getDesignatedAddTank();
        const chasingAdd = !!(g.adds.length > 0 && addTankNow && u === addTankNow);
        const urgent = !!(chasingAdd || washDeb || soulDeb || edgeDeb || bombDeb || g.anaraSingularityTimer > 0 || g.anaraCascade || (g.starfallCountdown && g.starfallCountdown.goTimer > 0) || g.hazards.some((h) => h.isStarfall) || (boss.cast && (boss.cast.cone || boss.cast.line || boss.cast.ring || boss.cast.losFrom || boss.cast.name.includes('月神瀑流'))));
        const spd = g.putrefactionTimer > 0 && !edgeDeb ? 98 : urgent ? 240 : 185;
        if (d > 4) { u.x += (dx / d) * Math.min(d, spd * dt); u.y += (dy / d) * Math.min(d, spd * dt); }
      }
      clampToEllipse(u, (cfg.id === 'kathris' || cfg.id === 'minderel') ? ARX + 44 : ARX - 24, (cfg.id === 'kathris' || cfg.id === 'minderel') ? ARY + 20 : ARY - 20);
    }

    // 6. Crisp Soft Separation between AI teammates (so all 10 AI stay readable and never stack onto one pixel!)
    if (!snap) {
      for (let i = 0; i < aiTeam.length; i++) {
        for (let j = i + 1; j < aiTeam.length; j++) {
          const a = aiTeam[i], b = aiTeam[j];
          const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy);
          if (d > 0.1 && d < 28) {
            const push = (28 - d) * 0.35;
            a.x -= (dx / d) * push; a.y -= (dy / d) * push;
            b.x += (dx / d) * push; b.y += (dy / d) * push;
          }
        }
      }
    }
  }

  function clampToEllipse(u, rx, ry) {
    const nx = (u.x - CX) / rx, ny = (u.y - CY) / ry;
    const len = Math.hypot(nx, ny);
    if (len > 1) {
      u.x = CX + (nx / len) * rx;
      u.y = CY + (ny / len) * ry;
    }
  }

  // --- Main Update Loop ---
  function update(dt) {
    if (!g || g.paused || g.ended) return;

    g.elapsed += dt;
    if (g.invuln > 0) g.invuln = Math.max(0, g.invuln - dt);
    if (g.flash > 0) g.flash = Math.max(0, g.flash - dt * 2.4);
    if (g.introTimer > 0) g.introTimer = Math.max(0, g.introTimer - dt);
    if (g.subtitle) {
      g.subtitle.timer -= dt;
      if (g.subtitle.timer <= 0) g.subtitle = null;
    }
    if (g.shake > 0) g.shake = Math.max(0, g.shake - dt * 28);
    if (g.bannerTimer > 0) { g.bannerTimer -= dt; }
    for (const k in g.cooldowns) { if (g.cooldowns[k] > 0) g.cooldowns[k] = Math.max(0, g.cooldowns[k] - dt); }

    const boss = g.boss;
    const cfg = g.cfg;
    const p = g.squad[0];

    if (boss.hitFlash > 0) boss.hitFlash -= dt;
    if (g.partner && g.partner.hitFlash > 0) g.partner.hitFlash -= dt;
    if (g.partner && !g.partner.inSky && g.partner.diveY > 0) g.partner.diveY = Math.max(0, g.partner.diveY - dt * 6.8);
    if (g.partner && g.partner.mountAnim > 0) g.partner.mountAnim = Math.max(0, g.partner.mountAnim - dt);
    if (!(cfg.id === 'gloomlurker' && g.gloomSearch && !g.gloomSearch.found)) g.combatTime += dt;
    if (g.ghostBoss && g.ghostBoss.hitFlash > 0) g.ghostBoss.hitFlash -= dt;
    for (const tb of g.battalionTrio) { if (tb.hitFlash > 0) tb.hitFlash -= dt; }
    for (const cn of g.councilNodes) {
      if (cn.hitFlash > 0) cn.hitFlash -= dt;
      if (cn.barkskinTimer > 0) cn.barkskinTimer = Math.max(0, cn.barkskinTimer - dt);
    }
    if (g.anaraBulwark) {
      g.anaraBulwark.timer -= dt;
      if (g.anaraBulwark.timer <= 0) {
        const cleanStop = (g.anaraBulwark.hitCount || 0) === 0;
        g.anaraBulwark = null;
        if (g.playerHoldDps) g.playerHoldDps = false;
        if (cleanStop) scoreGood(p.x, p.y - 16, '🛡️ 完美停手规避壁垒抽蓝! 自动恢复输出');
        else addFloat(p.x, p.y - 16, '⚔️ 壁垒结束，恢复全力输出!', '#2ee59d', 15);
      }
    }
    if (g.anaraTankFire) {
      const af = g.anaraTankFire;
      af.timer -= dt;
      if (af.timer <= 0) {
        const ft = af.tank;
        g.anaraTankFire = null;
        g.shake = 9;
        spawnParticles(ft.x, ft.y, af.mode === 'umbral' ? '#c084fc' : '#38bdf8', 22, 190);
        g.vfx3d.push({ kind: 'shockwave', x: ft.x, y: ft.y, radius: af.radius, color: af.mode === 'umbral' ? '#c084fc' : '#38bdf8', life: 0.65, maxLife: 0.65 });
        if (Math.hypot(p.x - ft.x, p.y - ft.y) < af.radius) {
          loseHeart(`贴近了带【${af.name}】的坦克，吃到 20 码爆炸伤害！`);
        } else {
          scoreGood(p.x, p.y - 14, `🔥 完美远离坦克20码炸弹!`);
        }
      }
    }
    if (boss.vulnTimer > 0) boss.vulnTimer = Math.max(0, boss.vulnTimer - dt);
    if (boss.stunnedTimer > 0) boss.stunnedTimer = Math.max(0, boss.stunnedTimer - dt);
    if (g.hasteBuffTimer > 0) g.hasteBuffTimer = Math.max(0, g.hasteBuffTimer - dt);
    if (g.raidDpsPenaltyTimer > 0) g.raidDpsPenaltyTimer = Math.max(0, g.raidDpsPenaltyTimer - dt);
    if (g.waterBoilTimer > 0) {
      g.waterBoilTimer = Math.max(0, g.waterBoilTimer - dt);
      if (g.waterBoilTimer === 0) {
        say(g.squad[4], '💧 池水晾凉变蓝了！中瘴气立刻下水洗毒!', 3.6);
        showBanner('💧 池水已变凉！中【恶毒瘴气】快进外圈湖水洗掉！', 2.8);
        if (p.debuffs.some((d) => d.kind === 'wash_water')) VOICE.cue('wash_water', true);
      }
    }
    if (g.councilHurricaneTimer > 0) g.councilHurricaneTimer = Math.max(0, g.councilHurricaneTimer - dt);
    if (g.nythusDreamTimer > 0) g.nythusDreamTimer = Math.max(0, g.nythusDreamTimer - dt);

    // #5 Gharalis True Alternating Crocodile <-> Kathris Ghost Cycle!
    if (cfg.id === 'gharalis') {
      boss.subSprite = null; // ALWAYS guarantee 3D Crocodile model for Gharalis!
      if (g.ghostFleeing) {
        g.ghostFleeing.timer -= dt;
        if (g.ghostBoss) {
          g.ghostBoss.y -= 175 * dt;
          g.ghostBoss.x += Math.sin(g.elapsed * 8) * 35 * dt;
          if (Math.random() < 0.65) spawnParticles(g.ghostBoss.x, g.ghostBoss.y, '#c084fc', 2, 70);
        }
        if (g.ghostFleeing.timer <= 0) {
          g.ghostBoss = null;
          endBoss(true, '');
          return;
        }
      } else if (g.ghostBoss) {
        g.ghostBoss.windowTimer -= dt;
        if (g.ghostBoss.windowTimer <= 0) {
          resurrectGharalisCroc();
        }
      } else if (g.gharalisCycle >= 2) {
        g.gharalisMechCd -= dt;
        if (g.gharalisMechCd <= 0) {
          g.gharalisMechCd = 5.4;
          spawnGharalisAcidSpit(48, 1.9, 20);
          showBanner(`🐊 第 ${g.gharalisCycle} 轮鳄鱼喷吐【腐烂唾液】！顺时针拉离鱼头紫圈！`, 2.6);
        }
        g.gharalisBoilCd -= dt;
        if (g.gharalisBoilCd <= 0 && !boss.cast) {
          g.gharalisBoilCd = 11.5;
          boss.cast = {
            name: '沸腾尖啸(全水池沸腾5秒!)', elapsed: 0, dur: 2.0, interruptible: false,
            onFinish: () => {
              g.shake = 9;
              g.waterBoilTimer = 5.0;
              say(g.squad[3], '全水池沸腾 5 秒！严禁下水，等变蓝再洗瘴气！', 4.0);
              for (const u of [g.squad[0], g.squad[6], g.squad[9]]) {
                if (u) u.debuffs.push({ name: '恶毒瘴气(-30%速)', icon: '☠️', dur: 11.0, maxDur: 11.0, kind: 'wash_water', dispellable: false, advice: '等全池沸水变蓝再下水洗掉！' });
              }
            }
          };
        }
      }
    }

    // Advance Scripted Boss Flow when no mandatory gate is active
    const gateText = getActiveGateText();
    if (!gateText) {
      g.flowTime += dt;
      while (g.nextEventIdx < cfg.script.length && g.flowTime >= cfg.script[g.nextEventIdx].t) {
        runScriptEvent(cfg.script[g.nextEventIdx]);
        g.nextEventIdx++;
      }
      // Win when full flow completed AND real bubble damage reaches target HP threshold on ALL Bosses!
      // (#5 Gharalis ONLY wins when Kathris Ghost hits <= 40% HP and flies away!)
      const winHp = Math.round((boss.maxHp * (cfg.winHpPct ?? 0)) / 100);
      const partnerDone = !g.partner || !g.partner.visible || g.partner.hp <= 0;
      const trioDone = g.battalionTrio.length === 0 || g.battalionTrio.every((tb) => tb.hp <= 0);
      const councilDone = !cfg.hasCouncilFour || g.councilNodes.every((cn) => cn.hp <= 0);
      const reqAdds = g.adds.filter((a) => !(cfg.id === 'minderel' && a.type === 'claw_druid'));
      if (cfg.id !== 'gharalis' && g.flowTime >= cfg.duration && boss.hp <= winHp && partnerDone && trioDone && councilDone && reqAdds.length === 0 && !boss.cast && !g.ghostBoss && !g.shieldGate) {
        endBoss(true, '');
        return;
      }
    }

    // Automatic Combat for ALL Squad Members (Purple Warlock Chaos Bolt+Incinerate / Blue Enhancement Shaman Auto+Stormstrike+ChainLightning!)
    if (p.meleeSwing > 0) p.meleeSwing = Math.max(0, p.meleeSwing - dt);
    if (p.stormstrikeSwing > 0) p.stormstrikeSwing = Math.max(0, p.stormstrikeSwing - dt);
    if (p.castSwing > 0) p.castSwing = Math.max(0, p.castSwing - dt);
    if (p.stormstrikeCd > 0) p.stormstrikeCd = Math.max(0, p.stormstrikeCd - dt);
    if (p.chainLightningCd > 0) p.chainLightningCd = Math.max(0, p.chainLightningCd - dt);
    if (p.chaosBoltCd > 0) p.chaosBoltCd = Math.max(0, p.chaosBoltCd - dt);
    for (let li = g.lightningBolts.length - 1; li >= 0; li--) {
      g.lightningBolts[li].life -= dt;
      if (g.lightningBolts[li].life <= 0) g.lightningBolts.splice(li, 1);
    }
    if (p.spec === 'melee') {
      const mtgt = pickAutoTarget(p);
      p.meleeTarget = mtgt;
      p.meleeReach = getPlayerMeleeReach(mtgt);
      if (mtgt && mtgt.ent) {
        const md = Math.hypot(mtgt.ent.x - p.x, mtgt.ent.y - p.y);
        p.inMeleeRange = md <= p.meleeReach;
        p.outOfMeleeTimer = p.inMeleeRange ? 0 : (p.outOfMeleeTimer || 0) + dt;
      } else {
        p.inMeleeRange = false;
        p.outOfMeleeTimer = 0;
      }
    }
    const hasteMult = g.hasteBuffTimer > 0 ? 0.68 : 1.0;
    for (const u of g.squad) {
      u.bubbleCd -= dt;
      if (u.bubbleCd <= 0) {
        const badPoolSlow = (!u.isPlayer && g.raidDpsPenaltyTimer > 0) ? 1.85 : 1.0;
        const sizeSlow = (!u.isPlayer && g.squad.length >= 30) ? 2.1 : (!u.isPlayer && g.squad.length >= 16) ? 1.45 : 1.0;
        const baseCd = u.isPlayer ? (u.spec === 'melee' ? 0.36 : 0.42) : u.role === 'dps' ? 0.58 : 0.78;
        u.bubbleCd = baseCd * hasteMult * badPoolSlow * sizeSlow;
        fireAutoBubble(u);
      }
    }

    // Update Flying Spells & Bubbles -> Real Impact & HP Damage!
    for (let i = g.bubbles.length - 1; i >= 0; i--) {
      const b = g.bubbles[i];
      b.life -= dt;
      if (!b.targetEnt) { g.bubbles.splice(i, 1); continue; }
      const dx = b.targetEnt.x - b.x, dy = b.targetEnt.y - b.y, d = Math.hypot(dx, dy);
      if (d < 34 || b.life <= 0) {
        applyBubbleImpact(b);
        g.bubbles.splice(i, 1);
        continue;
      }
      const sp = b.speed || 580;
      const nx = dx / d, ny = dy / d;
      if (b.spellKind === 'incinerate') {
        // Serpentine fiery wave wiggle for Destruction Warlock Incinerate!
        const w = Math.sin(g.elapsed * 26 + (b.wavePhase || 0)) * 125;
        b.x += (nx * sp - ny * w) * dt;
        b.y += (ny * sp + nx * w) * dt;
      } else {
        b.x += nx * sp * dt;
        b.y += ny * sp * dt;
      }
      if (b.trail) {
        b.trail.push({ x: b.x, y: b.y });
        if (b.trail.length > (b.spellKind === 'chaos_bolt' ? 11 : 8)) b.trail.shift();
      }
    }

    // --- Boss Phase Transition Banner & 3D FX Timers ---
    if (g.phaseBannerTimer > 0) {
      g.phaseBannerTimer -= dt;
      if (phaseCinematicEl) {
        if (g.phaseBannerTimer <= 0.45 && g.phaseBannerTimer > 0) phaseCinematicEl.classList.add('fading');
        if (g.phaseBannerTimer <= 0) phaseCinematicEl.classList.add('hidden');
      }
    }
    if (g.phaseFx) {
      g.phaseFx.time += dt;
      if (g.phaseFx.time >= g.phaseFx.maxDur) g.phaseFx = null;
    }
    if (boss.meleeSwing > 0) boss.meleeSwing = Math.max(0, boss.meleeSwing - dt);

    // --- Real Boss Auto-Attacks (BOSS平A) & Tank Block/Parry Clash! ---
    g.bossMeleeCd -= dt;
    if (g.bossMeleeCd <= 0 && !boss.cast && boss.stunnedTimer <= 0 && !boss.shielded && !(g.gloomSearch && !g.gloomSearch.found)) {
      g.bossMeleeCd = 1.75 + Math.random() * 0.55;
      const activeTank = (g.cfg.id === 'battalion')
        ? getBattalionTanks(boss.battalionActive, boss.battalionCycle).bossTank
        : (boss.tankSwapped ? ((g.squad.find((u) => u.id === 'tank3')) || g.squad[2]) : g.squad[1]);
      if (activeTank) {
        const isRangedBoss =
          g.cfg.id === 'kathris' || g.cfg.id === 'anara' || g.cfg.id === 'sylvestris' ||
          (g.cfg.id === 'battalion' && boss.battalionActive === 2) ||
          (g.cfg.id === 'wild_king' && boss.subSprite === 'raven');
        boss.meleeSwing = 0.36;
        boss.facing = Math.atan2(activeTank.y - boss.y, activeTank.x - boss.x);
        const col = getBossThemeColor(g.cfg.id, boss.subSprite);
        if (isRangedBoss) {
          g.vfx3d.push({
            kind: 'boss_bolt',
            fromX: boss.x, fromY: boss.y,
            toX: activeTank.x, toY: activeTank.y,
            color: col, life: 0.42, maxLife: 0.42
          });
        } else {
          g.vfx3d.push({
            kind: 'melee_slash',
            x: (boss.x + activeTank.x) * 0.5,
            y: (boss.y + activeTank.y) * 0.5,
            angle: boss.facing,
            color: col,
            life: 0.34, maxLife: 0.34
          });
        }
        spawnParticles(activeTank.x, activeTank.y - 6, '#7dd3fc', 6, 110);
        if (Math.random() < 0.45) {
          addFloat(activeTank.x, activeTank.y - 26, Math.random() < 0.55 ? '🛡️ 格挡' : '⚔️ 招架', '#93c5fd', 12);
        }
      }
    }
    // #4 Permanent 1.2M Mist Lurker: moves to healer-range Off-Tank anchor + low-damage swings + Healer beam on OT!
    if (g.mistLurker && g.squad[2] && !(g.gloomSearch && !g.gloomSearch.found)) {
      const ml = g.mistLurker;
      if (ml.tx !== undefined) {
        const mdx = ml.tx - ml.x, mdy = ml.ty - ml.y, md = Math.hypot(mdx, mdy);
        if (md > 4) { ml.x += (mdx / md) * 85 * dt; ml.y += (mdy / md) * 85 * dt; }
      }
      g.lurkerMeleeCd -= dt;
      if (g.lurkerMeleeCd <= 0) {
        g.lurkerMeleeCd = 2.1;
        const ot = g.squad[2];
        g.vfx3d.push({
          kind: 'melee_slash',
          x: (ml.x + ot.x) * 0.5,
          y: (ml.y + ot.y) * 0.5,
          angle: Math.atan2(ot.y - ml.y, ot.x - ml.x),
          color: '#5eead4', life: 0.30, maxLife: 0.30
        });
        if (g.squad[3]) {
          g.vfx3d.push({ kind: 'heal_beam', fromX: g.squad[3].x, fromY: g.squad[3].y, toX: ot.x, toY: ot.y, color: '#34d399', life: 0.55, maxLife: 0.55 });
        }
      }
    }
    // #4 Old Gloomlurker Opening Fog Search Discovery Logic!
    if (cfg.id === 'gloomlurker' && g.gloomSearch && !g.gloomSearch.found) {
      const gs = g.gloomSearch;
      const wp = gs.waypoints[gs.wpIdx];
      if (wp && Math.hypot(g.squad[1].x - wp.x, g.squad[1].y - wp.y) < 48 && gs.wpIdx < gs.waypoints.length - 1) {
        gs.wpIdx++;
      }
      const spotted = [p, g.squad[1], g.squad[2], (g.squad.find((u) => u.id === 'tank3'))].some((u) => u && Math.hypot(u.x - boss.x, u.y - boss.y) < 215);
      if (spotted) {
        gs.found = true;
        const tr = gs.treeAnchor;
        const sx = tr.x < CX ? 1 : -1;
        const sy = tr.y < CY ? 1 : -1;
        // Pull Boss right next to the Shore Tree Trunk so MT puts his back against the tree!
        boss.tx = Math.round(tr.x + sx * 68);
        boss.ty = Math.round(tr.y + sy * 46);
        // Pull 120W Mist Lurker cleanly ~235px laterally across the flank — clearly separated from Boss yet well within Healer range!
        if (g.mistLurker) {
          const lp = { x: boss.tx + sx * 235, y: boss.ty + sy * 16 };
          clampToEllipse(lp, ARX - 52, ARY - 38);
          g.mistLurker.tx = Math.round(lp.x);
          g.mistLurker.ty = Math.round(lp.y);
          g.beams.push({ fromX: g.squad[2].x, fromY: g.squad[2].y, toX: g.mistLurker.x, toY: g.mistLurker.y, color: '#5eead4', life: 0.7 });
        }
        g.beams.push({ fromX: g.squad[1].x, fromY: g.squad[1].y, toX: boss.x, toY: boss.y, color: '#38bdf8', life: 0.7 });
        g.vfx3d.push({ kind: 'shockwave', x: boss.x, y: boss.y, radius: 135, color: '#5eead4', life: 0.7, maxLife: 0.7 });
        g.phaseIdx = 1;
        g.phaseLabel = `找到 Boss(${tr.name}) · 背靠大树开怪!`;
        renderFlowStepper();
        scoreGood(boss.x, boss.y, `👁️ 迷雾寻怪成功！拉去【${tr.name}】背靠防击退！`);
        showBanner(`👁️ 迷雾中发现【老暮暗潜伏者】与【120万浓雾潜伏者】！主坦拉去【${tr.name}】背靠防击退，副坦近距拉120万保治疗！`, 4.6);
        say(g.squad[1], `👁️ 找到 Boss 了！我拉到【${tr.name}】背靠树干吃击退！`, 4.4);
        say(g.squad[2], '120万【浓雾潜伏者】我接稳拉在治疗射程内，不会离太远断奶！', 4.4);
      }
    }
    // Raid Healers top up injured Player slowly + cast ambient green healing beams on active Tank!
    if (g.playerHealDelay > 0) g.playerHealDelay -= dt;
    else if (g.playerHp > 0 && g.playerHp < g.playerMaxHp) {
      g.playerHealTick -= dt;
      if (g.playerHealTick <= 0) {
        g.playerHealTick = 1.15;
        const healAmt = Math.min(g.playerMaxHp - g.playerHp, Math.round(g.playerMaxHp * 0.08));
        g.playerHp += healAmt;
        renderPlayerHp();
        const hl = g.squad[3];
        if (hl) {
          g.vfx3d.push({ kind: 'heal_beam', fromX: hl.x, fromY: hl.y, toX: p.x, toY: p.y, color: '#34d399', life: 0.55, maxLife: 0.55 });
        }
        addFloat(p.x, p.y - 18, `+${healAmt} 治疗`, '#4ade80', 13);
      }
    }
    g.healerCastCd -= dt;
    if (g.healerCastCd <= 0) {
      g.healerCastCd = 2.4 + Math.random() * 0.8;
      const hl = Math.random() < 0.5 ? g.squad[3] : g.squad[4];
      const tk = boss.tankSwapped ? g.squad[2] : g.squad[1];
      if (hl && tk) {
        g.vfx3d.push({ kind: 'heal_beam', fromX: hl.x, fromY: hl.y, toX: tk.x, toY: tk.y, color: '#34d399', life: 0.52, maxLife: 0.52 });
      }
    }
    for (let vi = g.vfx3d.length - 1; vi >= 0; vi--) {
      g.vfx3d[vi].life -= dt;
      if (g.vfx3d[vi].life <= 0) g.vfx3d.splice(vi, 1);
    }

    // #3 Astrea Prismatic Shield: Continuous heavy raid Arcane pulse + radial rings of exploding Arcane Orbs!
    if (g.shieldGate) {
      g.shieldGate.orbTick -= dt;
      if (g.shieldGate.orbTick <= 0) {
        g.shieldGate.orbTick = 1.65;
        g.shieldGate.waveIdx = (g.shieldGate.waveIdx || 0) + 1;
        const orbCount = 6;
        const baseA = g.shieldGate.waveIdx * 0.52;
        const ox = boss.x, oy = boss.y;
        spawnParticles(ox, oy, '#c084fc', 14, 140);
        g.vfx3d.push({ kind: 'shockwave', x: ox, y: oy, radius: 360, color: '#c084fc', life: 0.6, maxLife: 0.6 });
        if (g.playerHp > g.playerMaxHp * 0.28) {
          g.playerHp = Math.max(Math.round(g.playerMaxHp * 0.22), g.playerHp - Math.round(g.playerMaxHp * 0.10));
          g.playerHealDelay = 0.7;
          renderPlayerHp();
          addFloat(p.x, p.y - 20, '⚡ 棱彩护盾全团奥术脉冲!', '#c084fc', 13);
        }
        for (let k = 0; k < orbCount; k++) {
          const a = baseA + (k / orbCount) * Math.PI * 2;
          g.hazards.push({
            x: ox + Math.cos(a) * 28,
            y: oy + Math.sin(a) * 28,
            vx: Math.cos(a) * 138,
            vy: Math.sin(a) * 138,
            radius: 17,
            dur: 5.5,
            maxDur: 5.5,
            color: '#c084fc',
            label: '炸团紫球',
            kind: 'radial_orb'
          });
        }
      }
    }
    if (g.putrefactionTimer > 0) {
      g.putrefactionTimer = Math.max(0, g.putrefactionTimer - dt);
      g.putrefactionDropTick -= dt;
      if (g.putrefactionDropTick <= 0) {
        g.putrefactionDropTick = 1.65;
        for (const u of [p, g.squad[5], g.squad[8]]) {
          g.hazards.push({ x: u.x, y: u.y, radius: 44, dur: 3.0, maxDur: 3.0, color: '#84cc16', label: '孢子爆炸(5码)', kind: 'telegraph' });
        }
      }
    }
    if (g.felTrailTimer > 0) {
      g.felTrailTimer = Math.max(0, g.felTrailTimer - dt);
      g.felTrailTick -= dt;
      if (g.felTrailTick <= 0) {
        g.felTrailTick = 1.2;
        g.hazards.push({ x: boss.x, y: boss.y, radius: 42, dur: 11, maxDur: 11, color: '#22c55e', label: '邪能绿火', kind: 'mushroom_patch' });
      }
    }
    if (g.swapWindow) {
      g.swapWindow.dur -= dt;
      if (g.swapWindow.dur <= 0) {
        const sname = g.swapWindow.name;
        g.swapWindow = null;
        g.boss.tankSwapped = !g.boss.tankSwapped;
        p.debuffs = p.debuffs.filter((d) => d.kind !== 'tank_swap');
        // AI Main Tank & Off-Tank automatically complete the tank swap cleanly!
        say(g.squad[2], `副坦已自动接稳【${sname}】换嘲！`, 3.2);
        addFloat(g.boss.x, g.boss.y - 24, `🛡️ 双坦自动换嘲 (${sname})`, '#38bdf8', 15);
      }
    }

    // Player Movement
    if (p.stunTimer > 0) p.stunTimer = Math.max(0, p.stunTimer - dt);
    let mx = 0, my = 0;
    if (p.stunTimer <= 0) {
      if (p.fearTimer > 0) { p.fearTimer = Math.max(0, p.fearTimer - dt); mx = Math.cos(g.elapsed * 4.5); my = Math.sin(g.elapsed * 4.5); }
      else {
        if (keys['KeyW'] || keys['ArrowUp']) my -= 1;
        if (keys['KeyS'] || keys['ArrowDown']) my += 1;
        if (keys['KeyA'] || keys['ArrowLeft']) mx -= 1;
        if (keys['KeyD'] || keys['ArrowRight']) mx += 1;
      }
    }
    const onIce = g.icePatches.some((ip) => Math.hypot(p.x - ip.x, p.y - ip.y) < ip.r);
    const inWeb = g.hazards.some((hz) => hz.kind === 'spider_web' && Math.hypot(p.x - hz.x, p.y - hz.y) < hz.radius);
    const chillMult = cfg.id === 'stillwind' ? 0.90 : inWeb ? 0.55 : 1.0; // Biting Chill (-10%) / Spider Web (-45%)
    const spd = (onIce ? 175 : 260) * chillMult;
    const mlen = Math.hypot(mx, my);
    if (mlen > 0) { p.x += (mx / mlen) * spd * dt; p.y += (my / mlen) * spd * dt; }

    // Barrow Deeps Special Timers (Chillhowl Squall, Well of Sorrow Power Overwhelming, Khalith Fixate, Del'lynar Arcane Orbs)
    if (g.bdSquall) {
      g.bdSquall.timer -= dt;
      const dx = boss.x - p.x, dy = boss.y - p.y, d = Math.hypot(dx, dy);
      if (d > 22) { p.x += (dx / d) * 145 * dt; p.y += (dy / d) * 145 * dt; }
      if (g.bdSquall.timer <= 0) {
        const sr = g.bdSquall.slamRadius || 155;
        g.bdSquall = null;
        g.shake = 12;
        g.vfx3d.push({ kind: 'shockwave', x: boss.x, y: boss.y, radius: sr, color: '#38bdf8', life: 0.75, maxLife: 0.75 });
        if (Math.hypot(p.x - boss.x, p.y - boss.y) < sr) {
          loseHeart('未在【刺骨寒风】强拉时跑远，吃到了寒嚎的【狂怒重击】！');
        } else {
          scoreGood(p.x, p.y, '❄️ 完美逆风外跑躲开狂怒重击!');
        }
        g.hazards.push({ x: boss.x, y: boss.y, radius: 74, dur: 22, maxDur: 22, grace: 1.4, color: '#0284c7', label: '寒冰雪堆', kind: 'mushroom_patch' });
      }
    }
    if (g.bdPower) {
      g.bdPower.timer -= dt;
      g.bdPower.stackCd -= dt;
      if (g.bdPower.stackCd <= 0) {
        g.bdPower.stackCd = 1.75;
        g.bdPower.stacks++;
        if (g.bdPower.stacks >= g.bdPower.maxStacks) {
          g.bdPower.stacks = 2;
          loseHeart('【压倒之力】叠满 8 层未踩绿水消层，冰霜爆发致死！');
        } else if (g.bdPower.stacks >= 4) {
          addFloat(p.x, p.y - 24, `⚠️ 压倒之力 ${g.bdPower.stacks} 层！快踩绿水消层！`, '#fbbf24', 16);
        }
      }
      if (g.bdPower.timer <= 0) g.bdPower = null;
    }
    if (g.bdFixate && g.partner) {
      g.bdFixate.timer -= dt;
      const ft = g.bdFixate.target || p;
      const fdx = ft.x - g.partner.x, fdy = ft.y - g.partner.y, fd = Math.hypot(fdx, fdy);
      if (fd > 18) { g.partner.x += (fdx / fd) * 112 * dt; g.partner.y += (fdy / fd) * 112 * dt; }
      if (Math.hypot(p.x - g.partner.x, p.y - g.partner.y) < 34) {
        g.bdFixate = null;
        loseHeart('被红线盯人的【恐网者卡利斯】追上咬杀！请绕外围风筝并躲避蛛网！');
      } else if (g.bdFixate.timer <= 0) {
        g.bdFixate = null;
        scoreGood(p.x, p.y, '🕷️ 完美风筝恐网者卡利斯!');
      }
    }
    if (g.onyxiaBreath) {
      const ob = g.onyxiaBreath;
      ob.timer -= dt;
      if (ob.timer <= 0) {
        g.onyxiaBreath = null;
        g.shake = 16;
        const dx = ob.ex - ob.sx, dy = ob.ey - ob.sy;
        const len = Math.hypot(dx, dy) || 1;
        // Distance from player to the Deep Breath center line
        const perpDist = Math.abs((p.x - ob.sx) * (-dy / len) + (p.y - ob.sy) * (dx / len));
        for (let k = 0; k <= 6; k++) {
          const fx = ob.sx + (dx * k) / 6;
          const fy = ob.sy + (dy * k) / 6;
          spawnParticles(fx, fy, '#f97316', 14, 175);
          g.vfx3d.push({ kind: 'pillar_strike', x: fx, y: fy, radius: ob.width * 0.48, color: '#f97316', life: 0.85, maxLife: 0.85 });
        }
        sfx(140, 0.45, 'sawtooth', 0.075, 75);
        if (perpDist <= ob.width / 2 + 10) {
          loseHeart('未垂直跑出奥妮克希亚的【深呼吸】全图毁灭火道，被瞬间烧成灰烬！');
        } else {
          scoreGood(p.x, p.y, '🔥 完美垂直跑离奥妮克希亚【深呼吸】火道!');
        }
        boss.tx = CX; boss.ty = CY - 45;
      }
    }
    for (let oi = g.bdOrbs.length - 1; oi >= 0; oi--) {
      const ob = g.bdOrbs[oi];
      ob.timer -= dt;
      if (ob.timer <= 0) {
        g.bdOrbs.splice(oi, 1);
        g.shake = 10;
        g.vfx3d.push({ kind: 'shockwave', x: ob.x, y: ob.y, radius: ob.radius + 35, color: '#38bdf8', life: 0.7, maxLife: 0.7 });
        const inSoak = Math.hypot(p.x - ob.x, p.y - ob.y) <= ob.radius + 10;
        const hasVuln = p.debuffs.some((d) => d.kind === 'arcane_vuln');
        if (inSoak && hasVuln) {
          loseHeart('身上仍带【+500% 奥术脆弱】却强行连吃奥术宝珠，瞬间秒杀！');
        } else if (inSoak && !hasVuln) {
          p.debuffs.push({ name: '奥术脆弱(+500%易伤·勿连吃)', icon: '🔮', dur: ob.vulnDur, maxDur: ob.vulnDur, kind: 'arcane_vuln', dispellable: false, advice: '下波奥术宝珠严禁进圈，交给 B 组队友分摊！' });
          scoreGood(p.x, p.y, `🔮 完美分摊第 ${ob.waveNum} 波奥术宝珠!`);
        } else if (!inSoak && hasVuln) {
          scoreGood(p.x, p.y, '✨ 完美规避连吃，B 组队友已接替分摊!');
        } else {
          loseHeart(`你身上无易伤却未进圈分摊第 ${ob.waveNum} 波【奥术宝珠】，坦克吃满爆死！`);
        }
      }
    }

    // #8 Anara Time-Based Moonwell Phase Fill, Starfall 3-2-1 Countdown, 3-Wave Bridge AOE & P3 Singularity Pull+AOE!
    if (cfg.id === 'anara') {
      if (g.anaraMoonwell) {
        if (g.anaraMoonwell.phase === 1) {
          g.anaraMoonwell.progress = Math.min(1, g.flowTime / 26.2);
        } else if (g.anaraMoonwell.phase === 2) {
          g.anaraMoonwell.progress = Math.min(1, Math.max(0, (g.flowTime - 34.0) / 19.0));
        }
      }
      if (g.starfallCountdown) {
        const sc = g.starfallCountdown;
        if (sc.goTimer > 0) {
          sc.goTimer = Math.max(0, sc.goTimer - dt);
          if (sc.goTimer <= 0) g.starfallCountdown = null;
        } else {
          sc.elapsed += dt;
          const remNum = Math.max(1, Math.ceil(((sc.dur - sc.elapsed) / sc.dur) * 3));
          if (remNum < sc.lastNum && sc.elapsed < sc.dur) {
            sc.lastNum = remNum;
            sfx(remNum === 3 ? 520 : remNum === 2 ? 660 : 840, 0.09, 'triangle', 0.055);
            addFloat(boss.x, boss.y - 68, `⭐ 星落 ${remNum}!`, remNum === 1 ? '#ff3b5c' : remNum === 2 ? '#fb923c' : '#ffdf33', 24);
          }
        }
      }
      if (g.anaraCascade) {
        const ac = g.anaraCascade;
        ac.timer -= dt;
        if (ac.timer <= 0) {
          ac.waveNum++;
          ac.wavesLeft--;
          g.shake = 13;
          g.vfx3d.push({ kind: 'shockwave', x: CX, y: CY, radius: 480, color: '#bae6fd', life: 0.9, maxLife: 0.9 });
          sfx(180, 0.32, 'sawtooth', 0.06, 95);
          const safe = g.bridge && Math.abs(p.x - g.bridge.x) < g.bridge.w / 2 + 18 && Math.abs(p.y - g.bridge.y) < g.bridge.h / 2 + 20;
          if (!safe) {
            const ka = Math.atan2(p.y - CY, p.x - CX) || 0.5;
            p.x += Math.cos(ka) * 85; p.y += Math.sin(ka) * 65;
            clampToEllipse(p, (cfg.id === 'kathris' || cfg.id === 'minderel') ? ARX + 46 : ARX - 18, (cfg.id === 'kathris' || cfg.id === 'minderel') ? ARY + 22 : ARY - 18);
            loseHeart(`未钻进【6点石桥下】！吃到第 ${ac.waveNum}/3 波满能全屏击退 AOE！`, { dmg: Math.round(g.playerMaxHp * 0.52) });
          } else {
            scoreGood(p.x, p.y, `🌉 桥下完美规避第 ${ac.waveNum}/3 波击退AOE!`);
          }
          if (ac.wavesLeft > 0) ac.timer = ac.interval;
          else g.anaraCascade = null;
        }
      }
    }

    // #9 Elder Minderel Real-Time P1 Encounter Loop (Runs WHILE healing White Bear 8%->100%, BEFORE P2 unlocks!):
    // Wave 1: 2 high-HP Moon Priestess Riders (simultaneous 3-2-1 lethal Moonbeam Cannon + 65% HP 月神之怒 Buff melee retreat!)
    // Wave 2: Low-HP trash mobs (Raptor casting 衰弱 + Scout)
    // Wave 3: Rampaging Bear #1 (un-tankable -> kite! Heal White Bear to 100% before Bear #2 spawns!)
    if (cfg.id === 'minderel' && g.minderelP1 && g.whiteBear && g.whiteBear.active) {
      const mp = g.minderelP1;
      mp.time += dt;
      boss.shielded = true;
      // Continuous visible green healing beams from both Healers into Central White Bear!
      if (Math.floor(mp.time * 1.4) !== Math.floor((mp.time - dt) * 1.4)) {
        for (const hl of [g.squad[3], g.squad[4]]) {
          if (hl) g.vfx3d.push({ kind: 'heal_beam', fromX: hl.x, fromY: hl.y, toX: g.whiteBear.x, toY: g.whiteBear.y, color: '#2ee59d', life: 0.55, maxLife: 0.55 });
        }
      }
      // 1) Spawn 2 tanky elite Moon Priestess Riders on the outer LEFT & RIGHT compact Lake Islets (CX ± 455, CY + 58)!
      if (!mp.ridersSpawned && mp.time >= 0.4) {
        mp.ridersSpawned = true;
        g.adds.push(
          {
            id: 'rider_L', type: 'moon_rider', side: 'left', name: '左湖小岛·月光骑兵',
            x: CX - 455, y: CY + 58, hp: 5600, maxHp: 5600, color: '#bae6fd',
            rageTriggered: false, rageCast: 0, rageTimer: 0, rageRadius: 115,
            tauntedBy: g.squad[1], hitFlash: 0, stunTimer: 0
          },
          {
            id: 'rider_R', type: 'moon_rider', side: 'right', name: '右湖小岛·月光骑兵',
            x: CX + 455, y: CY + 58, hp: 5600, maxHp: 5600, color: '#7dd3fc',
            rageTriggered: false, rageCast: 0, rageTimer: 0, rageRadius: 115,
            tauntedBy: g.squad[2], hitFlash: 0, stunTimer: 0
          }
        );
        showBanner('⚔️ P1 开始！先集火左湖【月光骑兵】压至 50% 转右（躲 3-2-1 同步月光炮！），奶满上半场黑枝捆着的白熊进 P2！', 4.6);
      }
      // 2) Moon Riders: 50% HP 【月神之怒】 (2.6s Cast Warning -> 12.0s Active Buff while Tank mildly kites & Raid swaps to other Rider!)
      const aliveRiders = g.adds.filter((a) => a.type === 'moon_rider' && a.hp > 0);
      for (const r of aliveRiders) {
        if (!r.rageTriggered && r.hp <= r.maxHp * 0.50) {
          r.rageTriggered = true;
          r.rageCast = 2.6;
          r.rageTimer = 12.0;
          VOICE.cue('dodge', true);
          const tkTalk = r.side === 'left' ? g.squad[1] : g.squad[2];
          const otherTxt = r.side === 'left' ? '右侧骑兵' : '左侧骑兵';
          showBanner(`🔥【${r.name}】50% 血量开启【月神之怒】(12秒)！坦克外圈风筝减压，近战撤离转火${otherTxt}！`, 4.0);
          say(tkTalk, `${r.name} 50% 开月神之怒了！我略微风筝减压，大团先转火${otherTxt}！`, 4.4);
          addFloat(r.x, r.y - 44, '🔥 50% 月神之怒(12s) · 坦克风筝转火!', '#ff3b5c', 18);
        }
        if (r.rageCast > 0) {
          r.rageCast = Math.max(0, r.rageCast - dt);
        } else if (r.rageTimer > 0) {
          r.rageTimer = Math.max(0, r.rageTimer - dt);
          if (Math.hypot(p.x - r.x, p.y - r.y) < r.rageRadius) {
            loseHeart(`未远离 50%【月神之怒】Buff 的【${r.name}】！坦克正在风筝减压，快转火另一只！`);
          }
        }
      }
      // 3) Both Riders Killed -> Pressure drops massively!
      if (mp.ridersSpawned && aliveRiders.length === 0 && !mp.ridersClearedNotified) {
        mp.ridersClearedNotified = true;
        mp.cannonCountdown = null;
        scoreGood(CX, CY - 45, '🎉 双月光骑兵已打掉！月光炮彻底停了，压力骤减！');
        say(g.squad[3], '两只月光骑兵全打掉了！没有月光炮了压力大减，快把白熊奶满进 P2！', 4.4);
        if (g.phaseIdx < 1) { g.phaseIdx = 1; renderFlowStepper(); }
      }
      // 4) Dual Riders Simultaneous 3-2-1 Lethal 【月光炮】 while ANY Rider is alive!
      if (mp.cannonCountdown) {
        const cc = mp.cannonCountdown;
        cc.elapsed += dt;
        const remNum = Math.max(1, Math.ceil(((cc.dur - cc.elapsed) / cc.dur) * 3));
        if (remNum < cc.lastNum && cc.elapsed < cc.dur) {
          cc.lastNum = remNum;
          sfx(remNum === 3 ? 520 : remNum === 2 ? 680 : 880, 0.09, 'triangle', 0.055);
          addFloat(CX, CY - 140, `🌙 月光炮 ${remNum}!`, remNum === 1 ? '#ff3b5c' : '#ffdf33', 24);
        }
        if (cc.elapsed >= cc.dur) mp.cannonCountdown = null;
      }
      if (aliveRiders.length > 0) {
        mp.cannonCd -= dt;
        if (mp.cannonCd <= 0) {
          mp.cannonCd = 7.8;
          const dur = 2.55;
          const pairs = [];
          const otherPool = g.squad.filter((u) => !u.isPlayer && u.role !== 'tank');
          aliveRiders.forEach((r, idx) => {
            const tgt = idx === 0 ? p : (otherPool[(Math.floor(mp.time) + idx * 3) % otherPool.length] || g.squad[8]);
            const tx = tgt.x, ty = tgt.y;
            pairs.push({ riderId: r.id, x: tx, y: ty });
            g.hazards.push({
              x: tx, y: ty, radius: 62, dur, maxDur: dur,
              color: '#38bdf8', label: '月光炮(秒杀!)', kind: 'telegraph',
              isMoonCannon: true, fromRiderId: r.id
            });
          });
          mp.cannonCountdown = { elapsed: 0, dur, lastNum: 4, count: aliveRiders.length, pairs };
          VOICE.cue('dodge', true);
          showBanner(`🌙 ${aliveRiders.length === 2 ? '两个月光骑兵同时' : '月光骑兵'}释放【月光炮】！3-2-1 赶紧躲开秒杀！`, 2.6);
          say(g.squad[8], `${aliveRiders.length === 2 ? '两个骑兵同时' : '骑兵'}准备释放【月光炮】了！3-2-1 赶紧躲开！`, 2.8);
        }
      }
      // 5) Trash wave at 9.0s (Beefier Raptor casting 衰弱 + Moon Scout so they don't evaporate instantly!)
      if (!mp.trashSpawned && mp.time >= 9.0) {
        mp.trashSpawned = true;
        g.adds.push(
          {
            id: `rap_p1_${Date.now()}`, type: 'raptor', name: '冰岛猛禽(杂兵·断衰弱)',
            x: CX + 350, y: CY - 135, hp: 1500, maxHp: 1500, color: '#38bdf8',
            hitFlash: 0, stunTimer: 0, casting: { name: '衰弱(打白熊!)', elapsed: 0, dur: 3.4 }
          },
          {
            id: `scout_p1_${Date.now()}`, type: 'archer', name: '月林杂兵',
            x: CX - 340, y: CY - 130, hp: 1200, maxHp: 1200, color: '#94a3b8',
            hitFlash: 0, stunTimer: 0
          }
        );
        VOICE.cue('interrupt', true);
        say(g.squad[9], '刷出杂毛小怪了！按 [Q] 秒断右侧猛禽【衰弱】防扣白熊血！', 3.6);
      }
      // 6) First Rampaging Bear at 14.0s (Un-tankable -> Kite! Must heal Bear to 100% before Bear #2 at 38s!)
      if (!mp.bear1Spawned && mp.time >= 14.0) {
        mp.bear1Spawned = true;
        if (g.phaseIdx < 1) { g.phaseIdx = 1; renderFlowStepper(); }
        g.adds.push({
          id: `claw_p1_1_${Date.now()}`, type: 'claw_druid', name: '狂暴狗熊#1(坦克扛不住·风筝!)',
          x: CX + 390, y: CY - 120, hp: 3800, maxHp: 3800, color: '#ef4444',
          bearNum: 1, kiteByTank: true, zeroTouch: true, hitFlash: 0, stunTimer: 0
        });
        VOICE.cue('kite_spirit', true);
        showBanner('🐻 P1 第1只【狂暴狗熊】刷出！坦克扛不住只能风筝！赶在第 2 只熊刷出前奶满白熊进 P2！', 4.4);
        say((g.squad.find((u) => u.id === 'tank3')) || g.squad[2], '狂暴狗熊扛不住我外圈风筝！全团一边清完骑兵一边赶在第2只熊前奶满白熊进 P2！', 4.8);
      }
      // 7) Second Rampaging Bear at 38.0s if P1 hasn't finished healing White Bear yet!
      if (!mp.bear2Spawned && mp.time >= mp.bear2At) {
        mp.bear2Spawned = true;
        g.adds.push({
          id: `claw_p1_2_${Date.now()}`, type: 'claw_druid', name: '狂暴狗熊#2(危险·快奶进P2!)',
          x: CX - 390, y: CY - 120, hp: 3800, maxHp: 3800, color: '#dc2626',
          bearNum: 2, kiteByTank: true, zeroTouch: true, hitFlash: 0, stunTimer: 0
        });
        VOICE.cue('kite_spirit', true);
        showBanner('⚠️ 第 2 只【狂暴狗熊】已刷出！立刻左键帮奶白熊冲进 P2 或先点杀狗熊！', 4.4);
      }
    }

    // Singularity & Owl Wind
    if (g.anaraSingularityTimer > 0) {
      g.anaraSingularityTimer = Math.max(0, g.anaraSingularityTimer - dt);
      const dx = CX - p.x, dy = CY - p.y, d = Math.hypot(dx, dy);
      if (d > 10) { p.x += (dx / d) * 118 * dt; p.y += (dy / d) * 118 * dt; }
      if (d < 28) loseHeart('被 P3 中场无限【黑洞】吸进中心秒杀！');
      // P3 continuous black-hole raid AOE pulse pressure (healers fight to keep you up while you burn Boss away from the hole!)
      g.anaraP3AoeCd = (g.anaraP3AoeCd || 1.9) - dt;
      if (g.anaraP3AoeCd <= 0) {
        g.anaraP3AoeCd = 2.0;
        g.vfx3d.push({ kind: 'shockwave', x: CX, y: CY, radius: 420, color: '#a855f7', life: 0.75, maxLife: 0.75 });
        if (g.playerHp > g.playerMaxHp * 0.25) {
          g.playerHp = Math.max(Math.round(g.playerMaxHp * 0.22), g.playerHp - Math.round(g.playerMaxHp * 0.12));
          g.playerHealDelay = 0.7;
          renderPlayerHp();
          addFloat(p.x, p.y - 20, '🌑 P3全团AOE!', '#c084fc', 13);
        }
      }
    }
    if (g.windTimer > 0) {
      g.windTimer = Math.max(0, g.windTimer - dt);
      const a = Math.atan2(CY - g.windFromY, CX - g.windFromX);
      const push = onIce ? 75 : 230;
      p.x += Math.cos(a) * push * dt; p.y += Math.sin(a) * push * dt;
      if (g.windTimer <= 0 && g.owl) g.owl.active = false;
    }

    // Traps (#10 Stillwind Freezing Arrow: 3.0s armTimer before trap becomes active!)
    for (let i = g.traps.length - 1; i >= 0; i--) {
      const tr = g.traps[i];
      if (tr.armTimer > 0) {
        tr.armTimer = Math.max(0, tr.armTimer - dt);
        continue;
      }
      if (Math.hypot(p.x - tr.x, p.y - tr.y) < tr.r) {
        g.traps.splice(i, 1);
        g.icePatches.push({ x: tr.x, y: tr.y, r: 72 });
        p.stunTimer = 2.4;
        loseHeart('踩中已成型的【冰冻陷阱】被冻结晕眩！');
      }
    }

    // Gharalis Wide Oval Water Rim Check (Player + AI teammates visibly wash off Reeking Miasma!)
    if (cfg.hasWaterRim) {
      for (const u of g.squad) {
        const inWater = Math.hypot((u.x - CX) / 365, (u.y - CY) / 196) > 1.02;
        if (inWater) {
          if (u.isPlayer && g.waterBoilTimer > 0) loseHeart('池水正在【沸腾】！下水瞬间烫熟，等红泡变蓝再洗毒！');
          else if (g.waterBoilTimer <= 0) {
            const wIdx = u.debuffs.findIndex((d) => d.kind === 'wash_water');
            if (wIdx >= 0) {
              u.debuffs.splice(wIdx, 1);
              if (u.isPlayer) scoreGood(u.x, u.y, '进水秒洗恶毒瘴气!');
              else {
                spawnParticles(u.x, u.y, '#38bdf8', 9, 110);
                addFloat(u.x, u.y, '💧 队友进水洗毒!', '#38bdf8', 13);
              }
            }
          }
        }
      }
    }
    if (cfg.hasWind && Math.hypot((p.x - CX) / (ARX - 14), (p.y - CY) / (ARY - 14)) > 1) {
      loseHeart('被猫头鹰【呼嚎之风】吹下悬崖摔死！请站蓝色冰面顶风！');
    }
    if (cfg.hasFearRing && Math.hypot(p.x - boss.x, p.y - boss.y) < cfg.hasFearRing && p.fearTimer <= 0) {
      p.fearTimer = 2.2;
      addFloat(p.x, p.y, '😱 踩进近身恐惧光环!', '#c084fc', 16);
    }
    if (g.councilHurricaneTimer > 0) {
      const hs = g.councilHurricaneSpot || (g.councilNodes[2] ? { x: g.councilNodes[2].x, y: g.councilNodes[2].y, r: 135 } : null);
      if (hs && Math.hypot(p.x - hs.x, p.y - hs.y) < hs.r) {
        loseHeart('闯入了东侧 30 秒致命绿【飓风】！请沿东→北弧线逆时针轮转！');
      }
    }
    clampToEllipse(p, (cfg.id === 'kathris' || cfg.id === 'minderel') ? ARX + 46 : ARX - 18, (cfg.id === 'kathris' || cfg.id === 'minderel') ? ARY + 22 : ARY - 18);

    // Sync active Time-Lost Battalion trio coordinates & smoothly move waking/sleeping bosses!
    if (g.battalionTrio.length === 3) {
      for (const tb of g.battalionTrio) {
        if (tb.idx === boss.battalionActive && tb.state === 'active') {
          tb.x = boss.x; tb.y = boss.y;
        } else {
          const tdx = tb.tx - tb.x, tdy = tb.ty - tb.y, td = Math.hypot(tdx, tdy);
          if (td > 2) { tb.x += (tdx / td) * Math.min(td, 85 * dt); tb.y += (tdy / td) * Math.min(td, 85 * dt); }
        }
      }
    }

    // Update 10 Active Raid AI Teammates (2T + 2H + 3M + 3R)
    positionSquadOptimal(dt, false);

    // Debuffs, Cooperative AI Healer Dispels & speech timers
    const [aiHeal1, aiHeal2] = [g.squad[3], g.squad[4]];
    for (const u of g.squad) {
      if (u.speechTimer > 0) u.speechTimer -= dt;
      for (let i = u.debuffs.length - 1; i >= 0; i--) {
        const d = u.debuffs[i];
        d.dur -= dt;
        if (d.kind === 'bleed_dot' && u.isPlayer) {
          d.tickCd = (d.tickCd || 1.6) - dt;
          if (d.tickCd <= 0) {
            d.tickCd = 1.65;
            if (g.playerHp > g.playerMaxHp * 0.24) {
              g.playerHp = Math.max(Math.round(g.playerMaxHp * 0.20), g.playerHp - Math.round(g.playerMaxHp * 0.11));
              g.playerHealDelay = 0.45;
              renderPlayerHp();
              addFloat(u.x, u.y - 18, '🩸 锯齿倒钩流血!', '#ef4444', 13);
            }
          }
        }

        // Cooperative Healer AI: dispel AI teammates once they reach their designated safe drop zone!
        if (!u.isPlayer && d.kind === 'edge_dispel' && (Math.hypot(u.x - u.tx, u.y - u.ty) < 34 || d.dur < 4.0)) {
          u.debuffs.splice(i, 1);
          const caster = u.seed > 6 ? aiHeal2 : aiHeal1;
          g.beams.push({ fromX: caster.x, fromY: caster.y, toX: u.x, toY: u.y, color: '#38bdf8', life: 0.42 });
          if (d.isBlackHole) {
            for (let hi = g.hazards.length - 1; hi >= 0; hi--) {
              if (g.hazards[hi].isCollapsingStar && Math.hypot(g.hazards[hi].x - u.x, g.hazards[hi].y - u.y) < 190) {
                g.beams.push({ fromX: g.hazards[hi].x, fromY: g.hazards[hi].y, toX: u.x, toY: u.y, color: '#a855f7', life: 0.5 });
                spawnParticles(g.hazards[hi].x, g.hazards[hi].y, '#c084fc', 10, 120);
                g.hazards.splice(hi, 1);
              }
            }
          }
          g.hazards.push({
            x: u.x, y: u.y, radius: d.radius || 46, dur: 22, maxDur: 22,
            grace: 1.5,
            color: d.patchColor || '#b91c1c', label: d.patchName || '排毒区',
            kind: d.isBlackHole ? 'black_hole' : 'mushroom_patch',
            isCollapsingStar: !!d.isCollapsingStar
          });
          addFloat(u.x, u.y, `🧼 ${caster.name}排边驱散!`, '#38bdf8', 13);
          continue;
        }
        if (!u.isPlayer && d.kind === 'dispel' && d.maxDur - d.dur > (cfg.id === 'sylvestris' ? (0.8 + (u.seed % 5) * 0.42) : 2.6)) {
          // Leave player's own debuff for player to practice [E], while AI healers cooperatively cleanse AI teammates!
          u.debuffs.splice(i, 1);
          if (d.isFear) u.fearTimer = 0;
          const caster = u.seed > 6 ? aiHeal2 : aiHeal1;
          g.beams.push({ fromX: caster.x, fromY: caster.y, toX: u.x, toY: u.y, color: '#34d399', life: 0.35 });
          addFloat(u.x, u.y, `🧼 ${caster.name}秒驱`, '#34d399', 12);
          continue;
        }

        if (d.dur <= 0) {
          u.debuffs.splice(i, 1);
          if (d.kind === 'spread_bomb') {
            spawnParticles(u.x, u.y, '#ffdf33', u.isPlayer ? 16 : 9, 150);
            if (u.isPlayer) {
              const hit = g.squad.filter((o) => !o.isPlayer && Math.hypot(o.x - u.x, o.y - u.y) < d.radius).length;
              if (hit >= 1) loseHeart(`【${d.name}】未移出 10 码，炸到了 ${hit} 名队友！`);
              else scoreGood(u.x, u.y, `完美分散化解 ${d.name}!`);
            }
          } else if (d.kind === 'wash_water' && u.isPlayer) loseHeart('未及时下水洗掉【恶毒瘴气】！');
          else if (d.kind === 'chain_bloom' && u.isPlayer) loseHeart('未连按 [E] 消除【奥术绽放】炸团！');
          else if (d.kind === 'dispel' && u.isPlayer && d.name.includes('即死')) loseHeart(`未及时按 [E] 秒驱致命【${d.name}】！`);
          else if (d.kind === 'soul_rip') {
            const wave = getKathrisWaves()[d.waveIdx || 0] || getKathrisWaves()[0];
            let badSpot = false;
            if (u.isPlayer) {
              const wrongZone = !isInKathrisSector(u.x, u.y, wave);
              const overlapOldPool = g.hazards.some((hz) => hz.isKathrisPool && hz.waveIdx !== d.waveIdx && Math.hypot(hz.x - u.x, hz.y - u.y) < hz.radius + 16);
              const overlapAlly = g.squad.some((o) => !o.isPlayer && Math.hypot(o.x - u.x, o.y - u.y) < 28);
              if (wrongZone || overlapOldPool) {
                // Realistic WoW consequence: NOT instant death — drops a PERMANENT purple pool in a terrible spot,
                // splits your soul away from the AoE cleave/stun cluster, and heavily disrupts teammate DPS!
                badSpot = true;
                g.raidDpsPenaltyTimer = 9.0;
                g.mistakes = (g.mistakes || 0) + 1;
                g.combo = 0;
                g.score = Math.max(0, (g.score || 0) - 60);
                const msg = overlapOldPool
                  ? `⚠️ 放圈与旧轮永久紫水重合！场地空间受损，队友输出受阻 (-45% DPS 9秒)`
                  : `⚠️ 未提前跑到【${wave.label}】！永久紫水落在了差位且幽灵脱群，队友被迫绕圈输出大幅下降 (-45% DPS 9秒)！`;
                showBanner(msg, 4.2);
                addFloat(u.x, u.y - 18, '⚠️ 放圈差位 · 全团输出受阻!', '#fbbf24', 18);
                say(g.squad[5], overlapOldPool ? '紫水放重合了！快让开别踩！' : '你没提前跑位，紫水把输出位堵死了，灵魂也漏在外面快自己点晕！', 4.4);
                sfx(210, 0.2, 'sawtooth', 0.06, 150);
              } else if (overlapAlly) {
                // Directly stacking on a teammate deals heavy non-fatal shadow splash (still survivable if full HP!)
                loseHeart('放圈与同波队友完全重叠，吃到暗影紫水溅射伤害！', { dmg: Math.round(g.playerMaxHp * 0.42) });
              } else {
                scoreGood(u.x, u.y, `完美【${wave.label}】紧凑放魂！快走开紫水A光幽灵!`);
              }
            }
            // PERMANENT purple shadow pool (NEVER vanishes!) — sleek compact footprint on enlarged Crypt floor
            g.hazards.push({
              x: u.x, y: u.y, radius: badSpot ? 28 : 19, dur: 9999, maxDur: 9999, grace: 2.0,
              color: badSpot ? '#a21caf' : '#7e22ce',
              label: badSpot ? '永久紫水(差位!)' : '',
              kind: 'mushroom_patch', isKathrisPool: true, waveIdx: d.waveIdx || 0
            });
            g.adds.push({
              id: `soul_${Date.now()}_${u.id}`, type: 'soul_mirror', name: badSpot ? '脱群之魂(快点晕!)' : '破碎之魂(群晕A掉!)',
              x: u.x, y: u.y, hp: d.spawnHp || 480, maxHp: d.spawnHp || 480, color: '#c084fc',
              gate: true, walksToBoss: true, hitFlash: 0, stunTimer: 0
            });
          }
        }
      }
    }

    if (boss.cast) {
      boss.cast.elapsed += dt;
      if (boss.cast.elapsed >= boss.cast.dur) { const fn = boss.cast.onFinish; boss.cast = null; if (fn) fn(); }
    }

    // Adds Update
    for (let i = g.adds.length - 1; i >= 0; i--) {
      const ad = g.adds[i];
      if (ad.hitFlash > 0) ad.hitFlash -= dt;
      if (ad.hp <= 0) {
        spawnParticles(ad.x, ad.y, ad.color, 14, 150);
        if (ad.dropCleansePool) {
          g.hazards.push({ x: ad.x, y: ad.y, radius: 52, dur: 22, maxDur: 22, color: '#2ee59d', label: '净化绿水(踩水消层!)', kind: 'cleanse_pool' });
          addFloat(ad.x, ad.y - 18, '💧 留下净化绿水 · 高层踩水消层!', '#2ee59d', 16);
        }
        if (ad.type === 'totem' && ad.totemKind === 'earth') {
          for (let ei = g.adds.length - 1; ei >= 0; ei--) {
            if (g.adds[ei].parentTotemId === ad.id) {
              spawnParticles(g.adds[ei].x, g.adds[ei].y, '#a3e635', 10, 110);
              g.adds.splice(ei, 1);
              if (ei < i) i--;
            }
          }
          addFloat(ad.x, ad.y - 22, '🪨 土图腾已拆 · 大地元素全部消散!', '#a3e635', 17);
        }
        if (ad.type === 'sonya_avatar') {
          boss.shielded = false;
          triggerPhaseTransition(3, '⚔️ 复仇化身已破 · 索尼娅无敌解除!', '全团集火斩杀索尼娅·暗影之谷！', '#2ee59d', 'transform');
        }
        scoreGood(ad.x, ad.y, ad.isCharmedAlly ? '💘 成功打破魅惑救下队友!' : `击杀 ${ad.name}!`);
        g.adds.splice(i, 1);
        continue;
      }
      if (ad.type === 'totem' && ad.totemKind === 'fire') {
        ad.pulseCd = (ad.pulseCd || 1.6) - dt;
        if (ad.pulseCd <= 0) {
          ad.pulseCd = 1.7;
          g.vfx3d.push({ kind: 'shockwave', x: ad.x, y: ad.y, radius: 260, color: '#ef4444', life: 0.55, maxLife: 0.55 });
          if (g.playerHp > g.playerMaxHp * 0.24) {
            g.playerHp = Math.max(Math.round(g.playerMaxHp * 0.2), g.playerHp - Math.round(g.playerMaxHp * 0.09));
            g.playerHealDelay = 0.65;
            renderPlayerHp();
            addFloat(p.x, p.y - 18, '🔥 火焰图腾灼烧 · 快先拆火图腾!', '#ef4444', 14);
          }
        }
      }
      if (ad.stunTimer > 0) { ad.stunTimer -= dt; continue; }
      if (ad.casting) {
        ad.casting.elapsed += dt;
        if (ad.casting.elapsed >= ad.casting.dur) {
          ad.casting.elapsed = 0;
          if (g.whiteBear) g.whiteBear.hp = Math.max(10, g.whiteBear.hp - 18);
          loseHeart(`漏断【${ad.name}】的衰弱读条！`);
        }
      }
      if (ad.walksToBoss) {
        const dx = boss.x - ad.x, dy = boss.y - ad.y, d = Math.hypot(dx, dy);
        if (d < 40) { loseHeart(`漏掉了【${ad.name}】撞到 Boss 引发暗伤团灭！`); g.adds.splice(i, 1); continue; }
        ad.x += (dx / d) * 30 * dt; ad.y += (dy / d) * 30 * dt;
      } else if (ad.type === 'moon_rider') {
        // Moon Priestess Riders: during 50% Lunar Rage cast she holds still; during active 12s Lunar Rage she slowly chases her kiting Tank; otherwise holds snow flank!
        const tk = ad.tauntedBy || (ad.side === 'left' ? g.squad[1] : g.squad[2]);
        if (ad.rageCast > 0) {
          // Stationary while casting Lunar Rage
        } else if (ad.rageTimer > 0 && tk) {
          const dx = tk.x - ad.x, dy = tk.y - ad.y, d = Math.hypot(dx, dy);
          if (d > 48) { ad.x += (dx / d) * 52 * dt; ad.y += (dy / d) * 52 * dt; }
        } else if (tk) {
          const tx = ad.side === 'left' ? CX - 320 : CX + 320, ty = CY + 38;
          const dx = tx - ad.x, dy = ty - ad.y, d = Math.hypot(dx, dy);
          if (d > 6) { ad.x += (dx / d) * 65 * dt; ad.y += (dy / d) * 65 * dt; }
        }
      } else if (ad.type === 'claw_druid' && ad.kiteByTank) {
        // Un-tankable Rampaging Bear: chases the Kite Tank smoothly around the outer rim; kills Player if Player gets too close!
        const kiter = (g.squad.find((u) => u.id === 'tank3')) || g.squad[2] || p;
        const dx = kiter.x - ad.x, dy = kiter.y - ad.y, d = Math.hypot(dx, dy);
        const dp = Math.hypot(p.x - ad.x, p.y - ad.y);
        if (ad.zeroTouch && dp < 30) { loseHeart(`被扛不住的【${ad.name}】贴脸拍死！狂暴狗熊只能风筝！`); continue; }
        if (d > 48) { ad.x += (dx / d) * 58 * dt; ad.y += (dy / d) * 58 * dt; }
      } else if (ad.chasesPlayer || ad.fixateTarget) {
        const chaseEnt = ad.fixateTarget || p;
        const dx = chaseEnt.x - ad.x, dy = chaseEnt.y - ad.y, d = Math.hypot(dx, dy);
        const dp = Math.hypot(p.x - ad.x, p.y - ad.y);
        if (ad.zeroTouch && dp < 30) { loseHeart(`被【${ad.name}】碰到了身体，瞬间引发 10 码爆炸团灭！`); g.adds.splice(i, 1); continue; }
        const stepSpd = ad.type === 'wild_spirit' ? 56 : 66;
        if (d > 24) { ad.x += (dx / d) * stepSpd * dt; ad.y += (dy / d) * stepSpd * dt; }
      } else if (ad.type === 'mist_horror') {
        // #4 Old Gloomlurker Mistforgotten Horror: spawns near Boss -> 3T (Scout Tank) immediately grabs & pulls it away from Boss (>240px) to stop green AOE healing!
        const scoutTank = getDesignatedAddTank() || (g.squad.find((u) => u.id === 'tank3')) || g.squad[1];
        if (!ad.tauntedBy && scoutTank && Math.hypot(scoutTank.x - ad.x, scoutTank.y - ad.y) < 135) {
          ad.tauntedBy = scoutTank;
          g.beams.push({ fromX: scoutTank.x, fromY: scoutTank.y, toX: ad.x, toY: ad.y, color: '#38bdf8', life: 0.55 });
          addFloat(ad.x, ad.y - 26, '🛡️ 3T接怪 · 正在拉离Boss防回血!', '#38bdf8', 15);
        }
        if (ad.tauntedBy) {
          const dx = ad.tauntedBy.x - ad.x, dy = ad.tauntedBy.y - ad.y, d = Math.hypot(dx, dy);
          if (d > 38) { ad.x += (dx / d) * 102 * dt; ad.y += (dy / d) * 102 * dt; }
        }
        // Real Renewing Fog: heals the HORROR ITSELF by 10% max HP per tick whenever kept too close to Boss (<225px)!
        if (Math.hypot(ad.x - boss.x, ad.y - boss.y) < 225) {
          ad.healBossCd = (ad.healBossCd || 1.4) - dt;
          if (ad.healBossCd <= 0) {
            ad.healBossCd = 1.4;
            ad.hp = Math.min(ad.maxHp, ad.hp + Math.round(ad.maxHp * 0.10));
            g.beams.push({ fromX: boss.x, fromY: boss.y, toX: ad.x, toY: ad.y, color: '#4ade80', life: 0.65 });
            g.vfx3d.push({ kind: 'shockwave', x: ad.x, y: ad.y, radius: 115, color: '#4ade80', life: 0.65, maxLife: 0.65 });
            addFloat(ad.x, ad.y - 26, '💚 复生迷雾 · 恐魔回血+10%!', '#4ade80', 16);
          }
        }
        // Real Writhing Agony: un-interruptible raid-wide pulse every ~2.2s until the Horror is killed!
        ad.agonyCd = (ad.agonyCd || 2.2) - dt;
        if (ad.agonyCd <= 0) {
          ad.agonyCd = 2.2;
          g.vfx3d.push({ kind: 'shockwave', x: ad.x, y: ad.y, radius: 260, color: '#a855f7', life: 0.55, maxLife: 0.55 });
          if (g.playerHp > g.playerMaxHp * 0.28) {
            g.playerHp = Math.max(Math.round(g.playerMaxHp * 0.22), g.playerHp - Math.round(g.playerMaxHp * 0.08));
            g.playerHealDelay = 0.65;
            renderPlayerHp();
            addFloat(p.x, p.y - 18, '☠️ 恐魔·扭曲痛楚(全团AoE)', '#c084fc', 13);
          }
        }
      } else if (ad.type === 'treant' || ad.type === 'archer' || ad.type === 'dryad' || ad.type === 'raptor') {
        // Council of Thorns: Ranged Kiter Tank (OT) slows & kites Treants along upper corridor!
        if (g.cfg.id === 'council') {
          const kiter = g.squad[2];
          ad.tauntedBy = kiter;
          const dx = kiter.x - ad.x, dy = kiter.y - ad.y, d = Math.hypot(dx, dy);
          if (d > 78) { ad.x += (dx / d) * 38 * dt; ad.y += (dy / d) * 38 * dt; } // Visibly slowed by frost kite CC!
        } else {
          // Dedicated Add Tank intercepts & gathers all spawned adds smoothly to Boss/DPS cleave anchor!
          const tgt = ad.tauntedBy || getDesignatedAddTank() || g.squad[2];
          if (tgt) {
            const dx = tgt.x - ad.x, dy = tgt.y - ad.y, d = Math.hypot(dx, dy);
            if (d > 32) { ad.x += (dx / d) * 86 * dt; ad.y += (dy / d) * 86 * dt; }
          }
        }
      }
    }

    // Hazards Update
    for (let i = g.hazards.length - 1; i >= 0; i--) {
      const h = g.hazards[i];
      h.dur -= dt;
      if (h.grace > 0) h.grace = Math.max(0, h.grace - dt);
      if (h.kind === 'telegraph' && h.dur <= 0) {
        g.shake = h.isStarfall ? 12 : h.isMoonCannon ? 10 : 5;
        spawnParticles(h.x, h.y, h.color, h.isStarfall ? 30 : h.isMoonCannon ? 22 : 10, h.isStarfall ? 210 : 165);
        if (h.isStarfall) {
          // Massive Boss-centered Starfall detonation: outer shockwave + 6 raining celestial skybeams!
          g.vfx3d.push({ kind: 'shockwave', x: h.x, y: h.y, radius: h.radius, color: '#7dd3fc', life: 0.78, maxLife: 0.78 });
          g.vfx3d.push({ kind: 'pillar_strike', x: h.x, y: h.y, radius: 58, color: '#e0f2fe', life: 0.72, maxLife: 0.72 });
          for (let si = 0; si < 5; si++) {
            const sa = (si / 5) * Math.PI * 2 + 0.35;
            const sr = h.radius * 0.56;
            g.vfx3d.push({ kind: 'pillar_strike', x: h.x + Math.cos(sa) * sr, y: h.y + Math.sin(sa) * sr, radius: 46, color: '#38bdf8', life: 0.68, maxLife: 0.68 });
          }
          sfx(220, 0.28, 'sawtooth', 0.055, 110);
        } else if (h.isMoonCannon) {
          // Dual Moon Priestess Rider lethal Moonbeam Cannon orbital strike!
          const srcRider = g.adds.find((a) => a.id === h.fromRiderId);
          if (srcRider) g.beams.push({ fromX: srcRider.x, fromY: srcRider.y, toX: h.x, toY: h.y, color: '#e0f2fe', life: 0.45 });
          g.vfx3d.push({ kind: 'pillar_strike', x: h.x, y: h.y, radius: h.radius, color: '#7dd3fc', life: 0.72, maxLife: 0.72 });
          g.vfx3d.push({ kind: 'shockwave', x: h.x, y: h.y, radius: h.radius * 1.25, color: '#fef08a', life: 0.62, maxLife: 0.62 });
          sfx(280, 0.24, 'sawtooth', 0.055, 130);
        } else {
          g.vfx3d.push({ kind: 'pillar_strike', x: h.x, y: h.y, radius: h.radius, color: h.color || '#ff595e', life: 0.65, maxLife: 0.65 });
        }
        if (Math.hypot(p.x - h.x, p.y - h.y) <= h.radius) {
          loseHeart(
            h.isStarfall ? '未在【星落】3-2-1 读条结束时移出脚下星落圈，被星落直接秒杀！'
            : h.isMoonCannon ? '未躲开月光骑兵 3-2-1 同步释放的【月光炮】，被直接秒杀！'
            : `未躲开地面【${h.label}】！`
          );
        } else if (h.isStarfall) {
          scoreGood(p.x, p.y, '⭐ 完美 3-2-1 躲开脚下星落!');
        } else if (h.isMoonCannon && Math.hypot(p.x - h.x, p.y - h.y) < h.radius + 115 && !g._cannonScored) {
          g._cannonScored = true;
          scoreGood(p.x, p.y, '🌙 完美 3-2-1 躲开双骑兵月光炮!');
          setTimeout(() => { if (g) g._cannonScored = false; }, 1200);
        }
        g.hazards.splice(i, 1); continue;
      }
      if (h.kind === 'acid_telegraph' && h.dur <= 0) {
        g.hazards.splice(i, 1);
        g.hazards.push({ x: h.x, y: h.y, radius: h.radius, dur: h.poolDur || 20, maxDur: h.poolDur || 20, grace: 0.6, color: '#c026d3', label: '紫酸池', kind: 'mushroom_patch' });
        continue;
      }
      if (h.kind === 'mushroom_patch' && !(h.grace > 0) && Math.hypot(p.x - h.x, p.y - h.y) < h.radius) {
        if (h.healsBossOnHit && g.invuln <= 0) {
          boss.hp = Math.min(boss.maxHp, boss.hp + Math.round(boss.maxHp * 0.05));
          g.beams.push({ fromX: p.x, fromY: p.y, toX: boss.x, toY: boss.y, color: '#4ade80', life: 0.75 });
          spawnParticles(boss.x, boss.y, '#4ade80', 14, 140);
          addFloat(boss.x, boss.y - 24, '💚 +5% 同化回血!', '#4ade80', 18);
        }
        loseHeart(h.healsBossOnHit ? '踩中绿色【同化】圈，给荒野之王回了 5% 血！' : `踩中了【${h.label}】！`);
      }
      else if (h.kind === 'black_hole' && !(h.grace > 0)) {
        const dx = h.x - p.x, dy = h.y - p.y, d = Math.hypot(dx, dy);
        if (d < h.radius * 1.5 && d > 8) { p.x += (dx / d) * 72 * dt; p.y += (dy / d) * 72 * dt; }
        if (d < 16) loseHeart('被【幽影黑洞】吸进中心秒杀！');
      } else if (h.kind === 'boomerang') {
        h.dist += h.dir * 180 * dt;
        if (h.dist >= h.maxDist) h.dir = -1;
        h.x = h.startX + Math.cos(h.angle) * h.dist;
        h.y = h.startY + Math.sin(h.angle) * h.dist;
        if (Math.hypot(p.x - h.x, p.y - h.y) < h.radius + 14) loseHeart('被折返的【旋流之风】击飞昏迷！');
        if (h.dir === -1 && h.dist <= 12) { g.hazards.splice(i, 1); continue; }
      } else if (h.kind === 'cleanse_pool') {
        if (g.bdPower && g.bdPower.stacks >= 2 && Math.hypot(p.x - h.x, p.y - h.y) < h.radius) {
          const cleared = g.bdPower.stacks;
          g.bdPower.stacks = 0;
          g.bdPower.stackCd = 2.0;
          spawnParticles(h.x, h.y, '#2ee59d', 16, 150);
          scoreGood(p.x, p.y, `💧 踩绿水清空 ${cleared} 层压倒之力!`);
          g.hazards.splice(i, 1); continue;
        }
      } else if (h.kind === 'radial_orb') {
        h.x += h.vx * dt;
        h.y += h.vy * dt;
        if (Math.hypot((h.x - CX) / (ARX + 24), (h.y - CY) / (ARY + 24)) > 1.04) {
          g.hazards.splice(i, 1); continue;
        }
        if (Math.hypot(p.x - h.x, p.y - h.y) < h.radius + 12) {
          g.shake = 10;
          spawnParticles(h.x, h.y, h.isSnowball ? '#e0f2fe' : '#e879f9', 18, 175);
          loseHeart(h.isSnowball ? '撞上了寒嚎掷出的【滚雪巨石】！请提前横向侧移！' : '撞上了阿斯特蕾亚以自身为中心发射的【奥术炸团球】！');
          g.hazards.splice(i, 1); continue;
        }
      }
      if (h.dur <= 0) g.hazards.splice(i, 1);
    }

    for (let i = g.particles.length - 1; i >= 0; i--) { const pt = g.particles[i]; pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.life -= dt; if (pt.life <= 0) g.particles.splice(i, 1); }
    for (let i = g.afterimages.length - 1; i >= 0; i--) { g.afterimages[i].life -= dt; if (g.afterimages[i].life <= 0) g.afterimages.splice(i, 1); }
    for (let i = g.beams.length - 1; i >= 0; i--) { g.beams[i].life -= dt; if (g.beams[i].life <= 0) g.beams.splice(i, 1); }
    for (let i = g.floats.length - 1; i >= 0; i--) { const fl = g.floats[i]; fl.y += fl.vy * dt; fl.life -= dt; if (fl.life <= 0) g.floats.splice(i, 1); }
  }

  function endBoss(victory, reason) {
    g.ended = true;
    const cfg = g.cfg;
    const card = document.getElementById('endCard');
    card.className = `popup-card end-card ${victory ? 'victory' : 'kicked'}`;

    const total = g.goodCount + (g.mistakes || 0);
    const acc = total > 0 ? Math.round((g.goodCount / total) * 100) : 100;
    let rank = 'F';
    if (victory) {
      if (difficulty === 'hard') rank = 'S+';
      else rank = (g.mistakes || 0) === 0 ? 'S' : (g.mistakes || 0) === 1 ? 'A' : 'B';
    }
    const rankEl = document.getElementById('endRank');
    if (rankEl) {
      rankEl.textContent = rank;
      rankEl.className = `end-rank ${rank === 'F' ? 'rank-f' : (rank === 'S' || rank === 'S+') ? 'rank-s' : rank === 'A' ? 'rank-a' : 'rank-b'}`;
    }

    let newBest = false;
    const starsEarned = victory ? ((g.mistakes || 0) === 0 ? 3 : (g.mistakes || 0) === 1 ? 2 : 1) : 0;
    const hpPctEnd = Math.round((g.playerHp / g.playerMaxHp) * 100);
    if (victory) {
      clearedMap[cfg.id] = Math.max(clearedMap[cfg.id] || 0, starsEarned);
      try { localStorage.setItem('hyjal_v4_cleared', JSON.stringify(clearedMap)); } catch {}
      const prev = bestMap[cfg.id];
      if (!prev || (g.score || 0) > (prev.score || 0)) {
        bestMap[cfg.id] = { score: g.score || 0, rank, stars: starsEarned, hpPct: hpPctEnd, difficulty, at: Date.now() };
        newBest = true;
        try { localStorage.setItem('hyjal_v5_best', JSON.stringify(bestMap)); } catch {}
      }
      document.getElementById('endEmblem').textContent = '★'.repeat(starsEarned);
      document.getElementById('endTitle').textContent = (newBest ? '🏆 新纪录！' : '') + (cfg.winHpPct > 0 ? `最优解通关！${cfg.cnName} 压至 10% 血！` : `最优解全流程通关：${cfg.cnName}！`);
      document.getElementById('endQuip').textContent = (g.mistakes || 0) === 0
        ? (difficulty === 'hard' ? '硬核模式零失误通关！你就是团长口中的神仙。' : '满血零失误！你可以关闭【站位图】检验自己的肌肉记忆了！')
        : `顺利走完 Boss 完整流程（失误 ${g.mistakes} 次）！再练一把冲击更高评级！`;
      document.getElementById('btnEndNext').classList.toggle('hidden', currentBossIdx >= BOSSES.length - 1 || isBossLocked(BOSSES[currentBossIdx + 1]));
      // Roll & display 2 authentic Boss Epic Loot drops!
      const lootWrap = document.getElementById('endLootWrap');
      const lootGrid = document.getElementById('endLootGrid');
      const drops = rollBossLoot(cfg.id);
      if (lootWrap && lootGrid && drops.length > 0) {
        lootWrap.classList.remove('hidden');
        lootGrid.innerHTML = drops.map((it, di) => `
          <div class="loot-item-card ${it.legendary ? 'legendary' : it.rare75 ? 'rare75' : ''}" data-loot-idx="${di}">
            <div class="loot-ico">${it.icon || '💎'}</div>
            <div class="loot-info">
              <div class="loot-title-row">
                <span class="loot-name">${it.name}</span>
                <span class="loot-ilvl">装等 ${it.ilvl || 65}${it.rare75 ? ' ★' : ''}</span>
              </div>
              <div class="loot-slot">${it.slot}</div>
              <div class="loot-stats">${it.stats || ''}</div>
              <div class="loot-effect">${it.effect || ''}</div>
              <span class="loot-roll-tag">🎲 点击需求 Roll 点拾取</span>
            </div>
          </div>
        `).join('');
        lootGrid.querySelectorAll('.loot-item-card').forEach((cardEl) => {
          cardEl.addEventListener('click', () => {
            if (cardEl.classList.contains('rolled')) return;
            const item = drops[Number(cardEl.dataset.lootIdx)];
            if (!item) return;
            const myRoll = 62 + Math.floor(Math.random() * 39); // Heroic high-roll feel (62~100)!
            cardEl.classList.add('rolled');
            const tag = cardEl.querySelector('.loot-roll-tag');
            if (tag) tag.textContent = `🎲 ${getDisplayName()} 掷出了 ${myRoll} 点！已拾取入库`;
            lootBag.push({ ...item, bossId: cfg.id, bossName: cfg.cnName, roll: myRoll, at: Date.now() });
            if (lootBag.length > 80) lootBag = lootBag.slice(-80);
            try { localStorage.setItem('hyjal_v6_loot_bag', JSON.stringify(lootBag)); } catch {}
            updateLootBtnCount();
            sfx(660, 0.11, 'triangle', 0.06, 988);
          });
        });
      }
      sfx(523, 0.14, 'square', 0.075, 659);
      setTimeout(() => sfx(784, 0.25, 'square', 0.075, 1046), 150);
    } else {
      const lootWrap = document.getElementById('endLootWrap');
      if (lootWrap) lootWrap.classList.add('hidden');
      document.getElementById('endEmblem').textContent = '👢💀';
      document.getElementById('endTitle').textContent = '你已阵亡 · 被移出团队';
      document.getElementById('endQuip').textContent = `“${reason}” — 你倒在了海加尔山顶峰！`;
      document.getElementById('btnEndNext').classList.add('hidden');
      sfx(240, 0.2, 'sawtooth', 0.085, 140);
      setTimeout(() => sfx(140, 0.35, 'sawtooth', 0.085, 85), 210);
    }
    const best = bestMap[cfg.id];
    document.getElementById('endMetrics').innerHTML = `
      <div class="metric-box"><span>得分</span><strong style="color:#ffdf33">${g.score || 0}</strong></div>
      <div class="metric-box"><span>最高连击</span><strong style="color:#38bdf8">×${g.maxCombo || 0}</strong></div>
      <div class="metric-box"><span>命中率</span><strong style="color:#2ee59d">${acc}%</strong></div>
      <div class="metric-box"><span>剩余血量</span><strong style="color:${hpPctEnd > 0 ? '#4ade80' : '#ff3b5c'}">${Math.round(g.playerHp).toLocaleString()} (${hpPctEnd}%)</strong></div>
      <div class="metric-box"><span>流程耗时</span><strong style="color:#ffdf33">${formatTime(g.elapsed)}</strong></div>
      ${best ? `<div class="metric-box"><span>最高纪录</span><strong style="color:#c084fc">${best.rank} · ${best.score}</strong></div>` : ''}
    `;
    endOverlayEl.classList.remove('hidden');
  }

  function formatTime(sec) {
    return `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(Math.floor(sec % 60)).padStart(2, '0')}`;
  }

  // --- Subtle Vignette & Screen Feedback (Pure-3D Overlay, Zero Redundant 2D Backdrop!) ---
  function drawAmbient() {
    if (!g) return;
    const vg = ctx.createRadialGradient(CX, CY, 280, CX, CY, 760);
    vg.addColorStop(0, 'rgba(0,0,0,0)');
    vg.addColorStop(1, 'rgba(0,0,0,0.42)');
    ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
  }

  function drawScreenFx() {
    if (!g) return;
    if (g.flash > 0) {
      ctx.save();
      const f = Math.min(1, g.flash);
      const grd = ctx.createRadialGradient(CX, CY, 220, CX, CY, 720);
      grd.addColorStop(0, 'rgba(255,59,92,0)');
      grd.addColorStop(1, `rgba(255,59,92,${(0.5 * f).toFixed(3)})`);
      ctx.fillStyle = grd; ctx.fillRect(0, 0, W, H);
      ctx.restore();
    }
    if (g.introTimer > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, g.introTimer / 0.45);
      ctx.fillStyle = 'rgba(7,9,15,0.82)';
      ctx.fillRect(0, 246, W, 190);
      ctx.strokeStyle = 'rgba(255,223,51,0.75)'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(0, 246); ctx.lineTo(W, 246); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, 436); ctx.lineTo(W, 436); ctx.stroke();
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffdf33'; ctx.font = '900 17px "Microsoft YaHei"';
      ctx.fillText(`BOSS #${g.cfg.index} · ${g.cfg.wing}`, CX, 288);
      ctx.fillStyle = '#fff'; ctx.font = '900 54px "Microsoft YaHei"';
      ctx.fillText(g.cfg.cnName, CX, 356);
      ctx.fillStyle = '#94a3b8'; ctx.font = 'bold 16px "Microsoft YaHei"';
      ctx.fillText('盯紧读条 · 看准点名 · 躲开地板', CX, 400);
      ctx.restore();
    }
  }

  // --- Pure-3D Tactical Floor Guide Overlay (All terrain/models rendered natively in WebGL 3D!) ---
  function drawWideArena(cfg, t) {
    if (cfg.hasWaterRim) {
      const boiling = g.waterBoilTimer > 0;
      drawFloorPill(CX, CY + ARY - 26, boiling ? `🔥 沸水严禁下水 ${g.waterBoilTimer.toFixed(1)}s` : '💧 外圈冷水可洗瘴气', boiling ? '#ff3b5c' : '#38bdf8');
    }

    // Draw Clean High-Contrast Tactical Guide Layer (Minimal Text + Bold Dark Pills!)
    if (showGuideMap) {
      const ov = getTacticalOverlay(cfg.id, g.boss);
      if (ov.sectors) {
        for (const s of ov.sectors) {
          ctx.save();
          ctx.beginPath();
          ctx.arc(s.ox, s.oy, s.rMax, s.aStart, s.aEnd);
          ctx.arc(s.ox, s.oy, s.rMin, s.aEnd, s.aStart, true);
          ctx.closePath();
          ctx.fillStyle = s.col + (s.active ? '26' : s.done ? '1c' : '12');
          ctx.fill();
          ctx.strokeStyle = s.col + (s.active ? 'cc' : '77');
          ctx.lineWidth = s.active ? 2.8 : 1.8;
          ctx.setLineDash(s.active ? [8, 5] : [5, 6]);
          ctx.stroke();
          // Draw subtle Near / Mid / Far depth tier arcs inside active sector!
          if (s.active) {
            ctx.setLineDash([4, 6]);
            ctx.lineWidth = 1.4;
            ctx.strokeStyle = 'rgba(255, 223, 51, 0.42)';
            for (const tr of [180, 248]) {
              ctx.beginPath();
              ctx.arc(s.ox, s.oy, tr, s.aStart, s.aEnd);
              ctx.stroke();
            }
          }
          ctx.setLineDash([]);
          ctx.restore();
          if (s.label) {
            const aMid = (s.aStart + s.aEnd) * 0.5;
            const lx = Math.max(170, Math.min(W - 170, s.ox + Math.cos(aMid) * (s.rMax - 18)));
            const ly = Math.max(85, Math.min(H - 55, s.oy + Math.sin(aMid) * (s.rMax - 18)));
            drawFloorPill(lx, ly, s.label, s.col);
          }
        }
      }
      for (const z of ov.zones) {
        ctx.save();
        ctx.beginPath(); ctx.ellipse(z.x, z.y, z.r, z.r * 0.65, 0, 0, Math.PI * 2);
        ctx.fillStyle = z.col + '18'; ctx.fill();
        ctx.strokeStyle = z.col + '99'; ctx.lineWidth = 2.4; ctx.setLineDash([7, 5]); ctx.stroke(); ctx.setLineDash([]);
        ctx.restore();
        if (z.label) drawFloorPill(z.x, z.y + z.r * 0.65 + 4, z.label, z.col);
      }
      for (const ar of ov.arrows) {
        drawTacticalArrow(ar.x1, ar.y1, ar.x2, ar.y2, ar.col, ar.label);
      }
      for (const m of ov.markers) {
        ctx.save();
        ctx.beginPath(); ctx.arc(m.x, m.y, 15, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(11,14,22,0.88)'; ctx.fill();
        ctx.lineWidth = 2.5; ctx.strokeStyle = '#ffffff'; ctx.stroke();
        ctx.fillStyle = '#ffdf33'; ctx.font = '900 14px Consolas, sans-serif'; ctx.textAlign = 'center';
        ctx.fillText(m.num, m.x, m.y + 5);
        ctx.restore();
        if (m.sub) drawFloorPill(m.x, m.y + 20, m.sub, '#ffdf33');
      }
    }

    // 3D Landmark Labels (6 o'clock Stone Bridge dynamically clarifies P1->P2 钻桥下 vs P2 上桥放黑洞!)
    if (g.bridge) {
      const mw = g.anaraMoonwell;
      const bLbl = g.anaraCascade
        ? '🌉 快钻6点桥下躲3连AOE!'
        : (mw && mw.phase === 2)
        ? '🌉 P2中黑洞全部上6点桥驱散!'
        : '🌉 6点石桥 (满光钻桥下)';
      const bCol = g.anaraCascade ? '#ff3b5c' : (mw && mw.phase === 2) ? '#c084fc' : '#ffdf33';
      drawFloorPill(g.bridge.x, g.bridge.y - 56, bLbl, bCol);
    }
    if (g.northPillar) drawFloorPill(g.northPillar.x, g.northPillar.y - 44, '🏛️ 12点石柱', '#ffdf33');
    for (const pil of g.pillars) drawFloorPill(pil.x, pil.y - 44, '🏛️ 石柱LoS', '#ffdf33');

    // #8 Anara Central Moonwell Light <-> Dark Time-Phase Energy Gauge!
    if (cfg.id === 'anara' && g.anaraMoonwell) {
      const mw = g.anaraMoonwell;
      const pct = Math.round(mw.progress * 100);
      ctx.save();
      ctx.beginPath(); ctx.arc(CX, CY, 68, 0, Math.PI * 2);
      ctx.fillStyle = mw.phase === 3 ? 'rgba(88,28,135,0.42)' : mw.phase === 1.5 ? 'rgba(224,242,254,0.34)' : mw.phase === 2 ? `rgba(88,28,135,${(0.14 + mw.progress * 0.34).toFixed(2)})` : `rgba(186,230,253,${(0.08 + mw.progress * 0.28).toFixed(2)})`;
      ctx.fill();
      ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(15,23,42,0.75)'; ctx.stroke();
      // Sweeping Time-Phase Arc!
      ctx.beginPath();
      ctx.arc(CX, CY, 68, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.max(0.02, mw.progress));
      ctx.lineWidth = 6;
      ctx.strokeStyle = mw.phase === 3 ? '#a855f7' : mw.phase === 2 ? '#c084fc' : mw.phase === 1.5 ? '#ffdf33' : '#7dd3fc';
      ctx.stroke();
      ctx.restore();
      const mwText = mw.phase === 1
        ? `🌙 月亮井充光 ${pct}% → 满光转P2`
        : mw.phase === 1.5
        ? `✨ 月井满光! 3连AOE (剩${g.anaraCascade ? g.anaraCascade.wavesLeft : 0}波)`
        : mw.phase === 2
        ? `🌑 月亮井转暗 ${pct}% → 全暗进P3`
        : `🌑 P3 月井全暗 · 无限黑洞强吸!`;
      drawFloorPill(CX, CY + 74, mwText, mw.phase === 2 || mw.phase === 3 ? '#c084fc' : '#7dd3fc');
    }

    // Stillwind Cliff + Ice Patches + Traps + Wind Streaks
    if (cfg.hasWind) {
      ctx.beginPath(); ctx.ellipse(CX, CY, ARX - 10, ARY - 10, 0, 0, Math.PI * 2);
      ctx.strokeStyle = '#ff3b5c'; ctx.lineWidth = 5; ctx.setLineDash([14, 10]); ctx.stroke(); ctx.setLineDash([]);
      for (const ip of g.icePatches) {
        ctx.beginPath(); ctx.arc(ip.x, ip.y, ip.r, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(56,189,248,0.42)'; ctx.fill();
        ctx.lineWidth = 3; ctx.strokeStyle = '#e0f2fe'; ctx.stroke();
        drawFloorPill(ip.x, ip.y - 10, '❄️ 安全冰面', '#38bdf8');
      }
      for (const tr of g.traps) {
        const arming = tr.armTimer > 0;
        ctx.save();
        ctx.beginPath(); ctx.arc(tr.x, tr.y, tr.r, 0, Math.PI * 2);
        ctx.fillStyle = arming ? 'rgba(250,204,21,0.22)' : 'rgba(56,189,248,0.38)'; ctx.fill();
        ctx.lineWidth = 3; ctx.strokeStyle = arming ? '#ffdf33' : '#38bdf8';
        if (arming) ctx.setLineDash([5, 4]);
        ctx.stroke(); ctx.setLineDash([]);
        ctx.fillStyle = arming ? '#ffdf33' : '#ffffff'; ctx.font = 'bold 10px "Microsoft YaHei"'; ctx.textAlign = 'center';
        ctx.fillText(arming ? `${tr.armTimer.toFixed(1)}s` : '冰陷阱!', tr.x, tr.y + 4);
        ctx.restore();
      }
      if (g.boss.subSprite === 'fire' && g.squad[1]) {
        // Jampanos Video #10: Subtle Burning Blade hidden Fire AoE ring around active Tank!
        const tk = g.boss.tankSwapped ? g.squad[2] : g.squad[1];
        ctx.save();
        ctx.beginPath(); ctx.arc(tk.x, tk.y, 56, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(249,115,22,0.14)'; ctx.fill();
        ctx.lineWidth = 2.2; ctx.strokeStyle = '#fb923c'; ctx.setLineDash([6, 5]); ctx.stroke(); ctx.setLineDash([]);
        ctx.restore();
        drawFloorPill(tk.x, tk.y - 76, '🔥 燃烧之刃AoE', '#fb923c');
      }
      if (g.windTimer > 0) {
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 4;
        for (let i = 0; i < 16; i++) {
          const off = ((t * 440 + i * 52) % 520) - 260;
          ctx.beginPath(); ctx.moveTo(CX + (i - 7.5) * 58, CY + off); ctx.lineTo(CX + (i - 7.5) * 58, CY + off + 55); ctx.stroke();
        }
      }
    }

    if (g.councilHurricaneTimer > 0) {
      const hs = g.councilHurricaneSpot || (g.councilNodes[2] ? { x: g.councilNodes[2].x, y: g.councilNodes[2].y, r: 135 } : null);
      if (hs) {
        ctx.save();
        ctx.beginPath(); ctx.arc(hs.x, hs.y, hs.r, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(34,197,94,0.24)'; ctx.fill();
        ctx.lineWidth = 4; ctx.strokeStyle = '#4ade80'; ctx.stroke();
        ctx.beginPath(); ctx.arc(hs.x, hs.y, hs.r * (0.55 + Math.sin(t * 4) * 0.08), t * 3, t * 3 + Math.PI * 1.4);
        ctx.lineWidth = 3.5; ctx.strokeStyle = '#bbf7d0'; ctx.stroke();
        ctx.restore();
        drawFloorPill(hs.x, hs.y - 10, `🌪️ 飓风 ${g.councilHurricaneTimer.toFixed(0)}s`, '#4ade80');
      }
    }
    if (cfg.hasFearRing) {
      ctx.beginPath(); ctx.arc(g.boss.x, g.boss.y, cfg.hasFearRing, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(147,51,234,0.18)'; ctx.fill();
      ctx.lineWidth = 2.5; ctx.strokeStyle = '#c084fc'; ctx.setLineDash([6, 6]); ctx.stroke(); ctx.setLineDash([]);
    }
    if (g.anaraSingularityTimer > 0) {
      // Compact, authentic central Moonwell Black Hole (pulls raid inward while Boss is pulled away to 12 o'clock!)
      ctx.save();
      ctx.beginPath(); ctx.arc(CX, CY, 68, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(124,58,237,0.24)'; ctx.fill();
      ctx.lineWidth = 3.5; ctx.strokeStyle = '#c084fc'; ctx.stroke();
      const rip = 68 - ((t * 58) % 44);
      ctx.beginPath(); ctx.arc(CX, CY, Math.max(24, rip), 0, Math.PI * 2);
      ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(192,132,252,0.55)'; ctx.stroke();
      ctx.beginPath(); ctx.arc(CX, CY, 24 + Math.sin(t * 10) * 2.5, 0, Math.PI * 2);
      ctx.fillStyle = '#07090f'; ctx.fill();
      ctx.lineWidth = 2.5; ctx.strokeStyle = '#a855f7'; ctx.stroke();
      ctx.restore();
    }
    // #9 Minderel P1 Dual Rider 3-2-1 Moonbeam Cannon Countdown & Bear #2 Soft-Enrage Timer!
    if (cfg.id === 'minderel' && g.minderelP1) {
      drawFloorPill(CX - 455, CY + 106, '🏝️ 左湖小岛', '#7dd3fc');
      drawFloorPill(CX + 455, CY + 106, '🏝️ 右湖小岛', '#7dd3fc');
      const mp = g.minderelP1;
      if (g.whiteBear && g.whiteBear.active) {
        if (mp.bear1Spawned && !mp.bear2Spawned) {
          const remB2 = Math.max(0, mp.bear2At - mp.time);
          drawFloorPill(CX + 300, CY - 228, `⏳ 距第2只狂暴狗熊: ${remB2.toFixed(1)}s — 快奶满白熊进P2!`, remB2 < 6 ? '#ff3b5c' : '#ffdf33');
        }
        if (mp.cannonCountdown) {
          const cc = mp.cannonCountdown;
          const num = Math.max(1, Math.ceil(((cc.dur - cc.elapsed) / cc.dur) * 3));
          ctx.save();
          ctx.textAlign = 'center';
          ctx.font = '900 21px "Microsoft YaHei", sans-serif';
          ctx.lineWidth = 5; ctx.strokeStyle = '#07090f';
          const cTit = cc.count === 2 ? '🌙 双骑兵同步【月光炮】· 快躲开秒杀!' : '🌙 月光骑兵【月光炮】· 快躲开秒杀!';
          ctx.strokeText(cTit, CX, CY - 172);
          ctx.fillStyle = '#fef08a';
          ctx.fillText(cTit, CX, CY - 172);
          ctx.font = '900 62px Consolas, "Microsoft YaHei", sans-serif';
          ctx.lineWidth = 8; ctx.strokeStyle = '#07090f';
          ctx.strokeText(`${num}`, CX, CY - 108);
          ctx.fillStyle = num === 1 ? '#ff3b5c' : num === 2 ? '#fb923c' : '#ffdf33';
          ctx.fillText(`${num}`, CX, CY - 108);
          ctx.restore();
        }
      }
    }
    // #8 Anara BIG Raid-Leader "3、2、1、走！" Starfall Countdown Callout!
    if (g.starfallCountdown) {
      const sc = g.starfallCountdown;
      ctx.save();
      ctx.textAlign = 'center';
      if (sc.goTimer > 0) {
        const pulse = 1 + Math.sin(t * 28) * 0.08;
        ctx.translate(CX, CY - 125);
        ctx.scale(pulse, pulse);
        ctx.font = '900 44px "Microsoft YaHei", sans-serif';
        ctx.lineWidth = 7; ctx.strokeStyle = '#07090f';
        ctx.strokeText('⚡ 走！！移出脚下星落圈！', 0, 0);
        ctx.fillStyle = '#2ee59d';
        ctx.fillText('⚡ 走！！移出脚下星落圈！', 0, 0);
      } else {
        const num = Math.max(1, Math.ceil(((sc.dur - sc.elapsed) / sc.dur) * 3));
        const col = num === 1 ? '#ff3b5c' : num === 2 ? '#fb923c' : '#ffdf33';
        ctx.font = '900 22px "Microsoft YaHei", sans-serif';
        ctx.lineWidth = 5; ctx.strokeStyle = '#07090f';
        ctx.strokeText('⭐ 星落读条(每人脚下快照) · 分散准备前移', CX, CY - 168);
        ctx.fillStyle = '#e0f2fe';
        ctx.fillText('⭐ 星落读条(每人脚下快照) · 分散准备前移', CX, CY - 168);
        ctx.font = '900 68px Consolas, "Microsoft YaHei", sans-serif';
        ctx.lineWidth = 8; ctx.strokeStyle = '#07090f';
        ctx.strokeText(`${num}`, CX, CY - 102);
        ctx.fillStyle = col;
        ctx.fillText(`${num}`, CX, CY - 102);
      }
      ctx.restore();
    }
  }

  function drawFloorPill(x, y, text, borderCol = '#ffdf33') {
    ctx.save();
    ctx.font = '900 12px "Microsoft YaHei", sans-serif';
    ctx.textAlign = 'center';
    const w = ctx.measureText(text).width + 16;
    const h = 21;
    const rx = Math.round(x - w / 2), ry = Math.round(y);
    ctx.fillStyle = 'rgba(7, 9, 15, 0.88)';
    ctx.beginPath(); ctx.roundRect(rx, ry, w, h, 5); ctx.fill();
    ctx.lineWidth = 1.8; ctx.strokeStyle = borderCol; ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.fillText(text, x, ry + 15);
    ctx.restore();
  }

  function drawTacticalArrow(x1, y1, x2, y2, col, label) {
    ctx.save();
    ctx.strokeStyle = '#07090f'; ctx.lineWidth = 7; ctx.setLineDash([10, 6]);
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    ctx.strokeStyle = col; ctx.fillStyle = col; ctx.lineWidth = 3.8;
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    ctx.setLineDash([]);
    const a = Math.atan2(y2 - y1, x2 - x1);
    ctx.beginPath();
    ctx.moveTo(x2, y2);
    ctx.lineTo(x2 - Math.cos(a - 0.45) * 16, y2 - Math.sin(a - 0.45) * 16);
    ctx.lineTo(x2 - Math.cos(a + 0.45) * 16, y2 - Math.sin(a + 0.45) * 16);
    ctx.closePath(); ctx.fill();
    ctx.lineWidth = 2; ctx.strokeStyle = '#07090f'; ctx.stroke();
    ctx.restore();
    if (label) {
      drawFloorPill((x1 + x2) / 2, (y1 + y2) / 2 - 24, label, col);
    }
  }

  function render() {
    if (!g) {
      if (window.HYJAL3D) HYJAL3D.setActive(false);
      ctx.fillStyle = '#07090f'; ctx.fillRect(0, 0, W, H);
      return;
    }
    const use3D = !!(window.HYJAL3D && HYJAL3D.canRender(g.cfg));
    if (window.HYJAL3D) HYJAL3D.setActive(use3D);
    if (use3D) {
      HYJAL3D.render(g);
      ctx.clearRect(0, 0, W, H);
    } else {
      ctx.fillStyle = '#0b1220'; ctx.fillRect(0, 0, W, H);
    }
    ctx.save();
    if (g.shake > 0) ctx.translate((Math.random() - 0.5) * g.shake, (Math.random() - 0.5) * g.shake);
    const t = g.elapsed;
    drawWideArena(g.cfg, t);
    drawAmbient();

    // Hazards
    for (const h of g.hazards) {
      ctx.save();
      ctx.beginPath(); ctx.arc(h.x, h.y, h.radius, 0, Math.PI * 2);
      if (h.kind === 'telegraph' || h.kind === 'acid_telegraph') {
        const prog = 1 - h.dur / h.maxDur;
        if (h.isStarfall) {
          // Huge Boss-centered locked Starfall AOE with falling starlight streaks!
          ctx.fillStyle = 'rgba(56, 189, 248, 0.20)'; ctx.fill();
          ctx.lineWidth = 5; ctx.strokeStyle = '#ff3b5c'; ctx.stroke();
          ctx.beginPath(); ctx.arc(h.x, h.y, h.radius * Math.max(0.10, prog), 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(255, 59, 92, 0.36)'; ctx.fill();
          ctx.strokeStyle = '#bae6fd'; ctx.lineWidth = 2.5;
          for (let s = 0; s < 7; s++) {
            const sa = s * 1.15 + t * 2.2;
            const sr = h.radius * (0.25 + (s % 3) * 0.26);
            const sx = h.x + Math.cos(sa) * sr, sy = h.y + Math.sin(sa) * sr;
            const drop = ((t * 190 + s * 29) % 44);
            ctx.beginPath(); ctx.moveTo(sx + 8, sy - 46 + drop); ctx.lineTo(sx, sy - 20 + drop); ctx.stroke();
          }
          ctx.fillStyle = '#ffffff'; ctx.font = '900 15px "Microsoft YaHei", sans-serif'; ctx.textAlign = 'center';
          ctx.lineWidth = 4; ctx.strokeStyle = '#07090f';
          ctx.strokeText(`⭐ 致命星落 · 快出圈! (${h.dur.toFixed(1)}s)`, h.x, h.y + 5);
          ctx.fillText(`⭐ 致命星落 · 快出圈! (${h.dur.toFixed(1)}s)`, h.x, h.y + 5);
        } else if (h.isMoonCannon) {
          // Dual Rider Moonbeam Cannon laser sightline + lethal target circle!
          const srcRider = g.adds.find((a) => a.id === h.fromRiderId);
          if (srcRider) {
            ctx.save();
            ctx.beginPath(); ctx.moveTo(srcRider.x, srcRider.y - 16); ctx.lineTo(h.x, h.y);
            ctx.strokeStyle = prog > 0.7 ? '#ff3b5c' : '#7dd3fc';
            ctx.lineWidth = 3 + prog * 4;
            ctx.setLineDash([10, 6]); ctx.stroke(); ctx.setLineDash([]);
            ctx.restore();
          }
          ctx.fillStyle = 'rgba(56, 189, 248, 0.24)'; ctx.fill();
          ctx.lineWidth = 4.5; ctx.strokeStyle = prog > 0.7 ? '#ff3b5c' : '#fef08a'; ctx.stroke();
          ctx.beginPath(); ctx.arc(h.x, h.y, h.radius * Math.max(0.10, prog), 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(255, 59, 92, 0.44)'; ctx.fill();
          ctx.fillStyle = '#ffffff'; ctx.font = '900 13px "Microsoft YaHei", sans-serif'; ctx.textAlign = 'center';
          ctx.lineWidth = 3.5; ctx.strokeStyle = '#07090f';
          ctx.strokeText(`🌙 月光炮! (${h.dur.toFixed(1)}s)`, h.x, h.y + 4);
          ctx.fillText(`🌙 月光炮! (${h.dur.toFixed(1)}s)`, h.x, h.y + 4);
        } else if (h.isArrowRain) {
          // Sylvestris Rain of Arrows: indigo volley circle with animated raining arrow streaks!
          ctx.fillStyle = 'rgba(129, 140, 248, 0.24)'; ctx.fill();
          ctx.lineWidth = 3.8; ctx.strokeStyle = prog > 0.72 ? '#ff3b5c' : '#818cf8'; ctx.stroke();
          ctx.beginPath(); ctx.arc(h.x, h.y, h.radius * Math.max(0.10, prog), 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(255, 59, 92, 0.36)'; ctx.fill();
          ctx.strokeStyle = '#e0e7ff'; ctx.lineWidth = 2.2;
          for (let a = 0; a < 5; a++) {
            const ox = h.x + ((a - 2) * h.radius * 0.34);
            const oy = h.y + ((a % 2 === 0 ? -1 : 1) * h.radius * 0.22);
            const fall = ((t * 210 + a * 23) % 36);
            ctx.beginPath(); ctx.moveTo(ox + 5, oy - 38 + fall); ctx.lineTo(ox, oy - 18 + fall); ctx.stroke();
          }
          ctx.fillStyle = '#ffffff'; ctx.font = '900 12px "Microsoft YaHei", sans-serif'; ctx.textAlign = 'center';
          ctx.lineWidth = 3; ctx.strokeStyle = '#07090f';
          ctx.strokeText('🏹 箭雨!', h.x, h.y + 4);
          ctx.fillText('🏹 箭雨!', h.x, h.y + 4);
        } else if (h.isBirdLeap) {
          // Stormwraith random pounce dive trajectory + target circle!
          if (g.partner && g.partner.visible) {
            ctx.save();
            ctx.beginPath(); ctx.moveTo(g.partner.x, g.partner.y - 14); ctx.lineTo(h.x, h.y);
            ctx.strokeStyle = '#7dd3fc'; ctx.lineWidth = 3.5; ctx.setLineDash([9, 5]); ctx.stroke(); ctx.setLineDash([]);
            ctx.restore();
          }
          ctx.fillStyle = 'rgba(56, 189, 248, 0.22)'; ctx.fill();
          ctx.lineWidth = 4; ctx.strokeStyle = prog > 0.72 ? '#ff3b5c' : '#38bdf8'; ctx.stroke();
          ctx.beginPath(); ctx.arc(h.x, h.y, h.radius * Math.max(0.10, prog), 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(255, 59, 92, 0.38)'; ctx.fill();
          ctx.fillStyle = '#ffffff'; ctx.font = '900 13px "Microsoft YaHei", sans-serif'; ctx.textAlign = 'center';
          ctx.lineWidth = 3.5; ctx.strokeStyle = '#07090f';
          ctx.strokeText(`🦅 角鹰兽扑人! (${h.dur.toFixed(1)}s)`, h.x, h.y + 4);
          ctx.fillText(`🦅 角鹰兽扑人! (${h.dur.toFixed(1)}s)`, h.x, h.y + 4);
        } else {
          ctx.fillStyle = 'rgba(255,59,92,0.22)'; ctx.fill();
          ctx.lineWidth = 4; ctx.strokeStyle = h.color; ctx.stroke();
          ctx.beginPath(); ctx.arc(h.x, h.y, h.radius * Math.max(0.08, prog), 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(255,59,92,0.48)'; ctx.fill();
        }
      } else if (h.kind === 'mushroom_patch') {
        const arming = h.grace > 0;
        ctx.fillStyle = arming ? 'rgba(255,223,51,0.22)' : (h.color + '66'); ctx.fill();
        ctx.lineWidth = 3;
        ctx.strokeStyle = arming ? '#ffdf33' : (h.isCollapsingStar ? '#7dd3fc' : '#07090f');
        if (arming) ctx.setLineDash([6, 4]);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = arming ? '#ffdf33' : '#fff'; ctx.font = 'bold 11px "Microsoft YaHei"'; ctx.textAlign = 'center';
        ctx.fillText(arming ? `快离开! ${h.grace.toFixed(1)}s` : (h.isCollapsingStar ? '★ 坍缩星辰' : h.label), h.x, h.y + 4);
      } else if (h.kind === 'black_hole') {
        const arming = h.grace > 0;
        ctx.fillStyle = arming ? 'rgba(255,223,51,0.22)' : 'rgba(124,58,237,0.3)'; ctx.fill();
        ctx.lineWidth = 2.6; ctx.strokeStyle = arming ? '#ffdf33' : '#c084fc';
        if (arming) ctx.setLineDash([6, 4]);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.beginPath(); ctx.arc(h.x, h.y, arming ? 7 : 11, 0, Math.PI * 2); ctx.fillStyle = '#07090f'; ctx.fill();
        if (arming) {
          ctx.fillStyle = '#ffdf33'; ctx.font = 'bold 11px "Microsoft YaHei"'; ctx.textAlign = 'center';
          ctx.fillText(`黑洞成型 ${h.grace.toFixed(1)}s`, h.x, h.y - 14);
        }
      } else if (h.kind === 'boomerang') {
        ctx.fillStyle = 'rgba(56,189,248,0.28)'; ctx.fill();
        ctx.lineWidth = 2.5; ctx.strokeStyle = '#7dd3fc'; ctx.stroke();
      } else if (h.kind === 'cleanse_pool') {
        ctx.fillStyle = 'rgba(46, 229, 157, 0.28)'; ctx.fill();
        ctx.lineWidth = 3; ctx.strokeStyle = '#2ee59d';
        ctx.setLineDash([7, 5]); ctx.lineDashOffset = -t * 36; ctx.stroke(); ctx.setLineDash([]);
        ctx.fillStyle = '#a7f3d0'; ctx.font = 'bold 11px "Microsoft YaHei"'; ctx.textAlign = 'center';
        ctx.fillText('💧 绿水(踩消压倒之力)', h.x, h.y + 4);
      } else if (h.kind === 'spider_web') {
        ctx.fillStyle = 'rgba(226, 232, 240, 0.22)'; ctx.fill();
        ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(241, 245, 249, 0.72)'; ctx.stroke();
        ctx.fillStyle = '#e2e8f0'; ctx.font = 'bold 10px "Microsoft YaHei"'; ctx.textAlign = 'center';
        ctx.fillText('🕸️ 减速蛛网', h.x, h.y + 4);
      } else if (h.kind === 'radial_orb') {
        ctx.beginPath(); ctx.arc(h.x, h.y, h.radius + (h.isSnowball ? 2 : 6) + Math.sin(t * 14) * 2, 0, Math.PI * 2);
        ctx.fillStyle = h.isSnowball ? 'rgba(224, 242, 254, 0.65)' : 'rgba(232, 121, 249, 0.22)'; ctx.fill();
        ctx.lineWidth = h.isSnowball ? 3 : 2.2; ctx.strokeStyle = h.isSnowball ? '#38bdf8' : '#e879f9'; ctx.stroke();
      }
      ctx.restore();
    }

    // Cast Telegraphs
    if (g.boss.cast) {
      const c = g.boss.cast;
      const prog = c.elapsed / c.dur;
      if (c.cone) {
        const coneAng = c.cone.overrideAngle !== undefined ? c.cone.overrideAngle : g.boss.facing;
        ctx.save();
        ctx.beginPath(); ctx.moveTo(g.boss.x, g.boss.y);
        ctx.arc(g.boss.x, g.boss.y, c.cone.radius, coneAng - c.cone.angle / 2, coneAng + c.cone.angle / 2);
        ctx.closePath();
        ctx.fillStyle = `rgba(255,59,92,${0.22 + prog * 0.48})`; ctx.fill();
        ctx.lineWidth = 4; ctx.strokeStyle = '#ffdf33'; ctx.stroke();
        ctx.restore();
      } else if (c.line) {
        ctx.save();
        ctx.translate(g.boss.x, g.boss.y); ctx.rotate(c.line.angle);
        ctx.fillStyle = `rgba(255,59,92,${0.25 + prog * 0.45})`; ctx.fillRect(0, -c.line.width / 2, 460, c.line.width);
        ctx.strokeStyle = '#ffdf33'; ctx.lineWidth = 3; ctx.strokeRect(0, -c.line.width / 2, 460, c.line.width);
        ctx.restore();
      } else if (c.starfallRing) {
        // Real per-player Starfall snapshot preview rings around each player's feet during 3-2-1 countdown!
        const sr = c.starfallRing.radius;
        const previewUnits = [g.squad[0], g.squad[5], g.squad[6], g.squad[7], g.squad[8], g.squad[9], g.squad[10], g.squad[3]];
        ctx.save();
        for (const u of previewUnits) {
          if (!u) continue;
          ctx.beginPath(); ctx.arc(u.x, u.y, sr, 0, Math.PI * 2);
          ctx.fillStyle = u.isPlayer ? `rgba(56, 189, 248, ${(0.18 + prog * 0.24).toFixed(2)})` : `rgba(56, 189, 248, ${(0.08 + prog * 0.12).toFixed(2)})`;
          ctx.fill();
          ctx.lineWidth = u.isPlayer ? 3.2 : 1.6;
          ctx.strokeStyle = prog > 0.7 ? '#ff3b5c' : '#7dd3fc';
          ctx.setLineDash([8, 5]); ctx.lineDashOffset = -t * 50; ctx.stroke(); ctx.setLineDash([]);
        }
        ctx.restore();
        if (g.squad[0]) drawFloorPill(g.squad[0].x, g.squad[0].y - sr - 14, '⭐ 星落锁定脚下 · 3-2-1立刻移出!', prog > 0.7 ? '#ff3b5c' : '#7dd3fc');
      } else if (c.ring) {
        ctx.save();
        ctx.beginPath(); ctx.arc(c.ring.x, c.ring.y, c.ring.radius, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(245,158,11,${0.18 + prog * 0.35})`; ctx.fill();
        ctx.lineWidth = 4; ctx.strokeStyle = c.ring.color; ctx.stroke();
        ctx.restore();
      } else if (c.losFrom) {
        ctx.save(); ctx.strokeStyle = '#c084fc'; ctx.lineWidth = 4; ctx.setLineDash([8, 6]);
        ctx.beginPath(); ctx.moveTo(c.losFrom.x, c.losFrom.y); ctx.lineTo(g.squad[0].x, g.squad[0].y); ctx.stroke();
        ctx.setLineDash([]); ctx.restore();
      }
    }

    // Beams
    for (const b of g.beams) {
      ctx.strokeStyle = b.color; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(b.fromX, b.fromY); ctx.lineTo(b.toX, b.toY); ctx.stroke();
    }

    // Pure-3D Boss Overlays (Overhead HP Bars, Aura Rings, Stun Stars & Name Pills!)
    if (g.cfg.hasCouncilFour) {
      for (const cn of g.councilNodes) {
        ctx.save();
        if (cn.hp <= 0) ctx.globalAlpha = 0.32;
        ctx.beginPath(); ctx.arc(cn.x, cn.y, 76, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(74, 222, 128, 0.34)'; ctx.lineWidth = 2; ctx.setLineDash([6, 5]); ctx.stroke(); ctx.setLineDash([]);
        if (cn.barkskinTimer > 0) {
          ctx.beginPath(); ctx.arc(cn.x, cn.y, 46 + Math.sin(t * 9) * 3, 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(245, 158, 11, 0.24)'; ctx.fill();
          ctx.lineWidth = 4; ctx.strokeStyle = '#f59e0b'; ctx.stroke();
        }
        ctx.restore();
        const pct = Math.max(0, (cn.hp / cn.maxHp) * 100);
        ctx.fillStyle = '#07090f'; ctx.fillRect(cn.x - 42, cn.y - 68, 84, 10);
        ctx.fillStyle = cn.hp <= 0 ? '#64748b' : cn.barkskinTimer > 0 ? '#f59e0b' : '#ef4444'; ctx.fillRect(cn.x - 40, cn.y - 66, 80 * (pct / 100), 6);
        const barkTag = cn.barkskinTimer > 0 ? `🛡️树皮-75% ${cn.name}` : `${cn.name} ${Math.round(pct)}%`;
        drawNamePill(cn.x, cn.y + 42, barkTag, cn.hp <= 0 ? '#94a3b8' : cn.barkskinTimer > 0 ? '#f59e0b' : '#ffdf33');
        if (cn.barkskinTimer > 0) drawFloorPill(cn.x, cn.y - 96, `🛡️ 树皮75%减伤 (${cn.barkskinTimer.toFixed(1)}s) · 转火!`, '#f59e0b');
      }
    } else if (g.battalionTrio.length === 3) {
      const { wakeTank } = getBattalionTanks(g.boss.battalionActive, g.boss.battalionCycle);
      for (const tb of g.battalionTrio) {
        const isAct = tb.state === 'active';
        const isWake = tb.state === 'waking';
        const isDead = tb.state === 'dead' || tb.hp <= 0;

        if (isWake && wakeTank) {
          ctx.save();
          ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 3; ctx.setLineDash([7, 5]);
          ctx.beginPath(); ctx.moveTo(wakeTank.x, wakeTank.y); ctx.lineTo(tb.x, tb.y); ctx.stroke();
          ctx.setLineDash([]);
          ctx.restore();
          drawFloorPill(wakeTank.x, wakeTank.y - 52, '🛡️ 嘲讽接稳!', '#38bdf8');
        }

        const pct = Math.max(0, (tb.hp / tb.maxHp) * 100);
        ctx.fillStyle = '#07090f'; ctx.fillRect(tb.x - 44, tb.y - 74, 88, 10);
        ctx.fillStyle = isDead ? '#64748b' : isAct ? '#ef4444' : isWake ? '#f59e0b' : '#38bdf8';
        ctx.fillRect(tb.x - 42, tb.y - 72, 84 * (pct / 100), 6);
        const tag = isDead
          ? `☠️ ${tb.name} (已击倒)`
          : isAct
          ? `⚔️ ${tb.name} ${Math.round(pct)}%`
          : isWake
          ? `⚡ ${tb.name} (提前解锁 ${Math.round(pct)}%)`
          : `💤 ${tb.name} (休眠·不可打 ${Math.round(pct)}%)`;
        drawNamePill(tb.x, tb.y + (isAct || isWake ? 48 : 38), tag, isDead ? '#64748b' : isAct ? '#ffdf33' : isWake ? '#fbbf24' : '#94a3b8');
      }
    } else {
      if (g.boss.stunnedTimer > 0) {
        for (let si = 0; si < 3; si++) {
          const sa = t * 4.5 + (si * Math.PI * 2) / 3;
          ctx.font = '15px serif'; ctx.textAlign = 'center';
          ctx.fillText('⭐', g.boss.x + Math.cos(sa) * 32, g.boss.y - 54 + Math.sin(sa) * 10);
        }
        drawFloorPill(g.boss.x, g.boss.y - 84, `💫 昏迷 ${g.boss.stunnedTimer.toFixed(1)}s`, '#ffdf33');
      }
      if (!(g.cfg.id === 'gloomlurker' && g.gloomSearch && !g.gloomSearch.found)) {
        const isMountedSyl = g.cfg.id === 'sylvestris' && g.partner && g.partner.mounted;
        drawNamePill(g.boss.x, g.boss.y + 48, isMountedSyl ? '🦅🏹 希尔维斯翠丝 · 骑乘风暴怨灵' : g.boss.shielded ? `🛡️ 无敌盾 · ${g.cfg.cnName}` : g.cfg.cnName, isMountedSyl ? '#7dd3fc' : '#ffdf33');
      }
    }

    // #13 Wild King: Shaman Grounding Totem Ring + Label (3D totem rendered in scene3d!)
    if (g.cfg.id === 'wild_king' && (g.boss.subSprite === 'lizard' || g.boss.subSprite === 'wild') && g.squad[1]) {
      const tx = g.squad[1].x + 34, ty = g.squad[1].y + 8;
      ctx.save();
      ctx.beginPath(); ctx.arc(tx, ty, 22 + Math.sin(t * 7) * 3, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(56,189,248,0.18)'; ctx.fill();
      ctx.lineWidth = 2; ctx.strokeStyle = '#38bdf8'; ctx.stroke();
      ctx.restore();
      drawFloorPill(tx, ty + 14, '⚡ 根基图腾', '#38bdf8');
    }

    // Special Entities Overlays (3D meshes rendered in scene3d!)
    if (g.partner && g.partner.visible && !g.partner.mounted) {
      if (!g.boss.shielded && g.partner.hp > 0) {
        ctx.save();
        ctx.beginPath(); ctx.arc(g.partner.x, g.partner.y, 78, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(56,189,248,0.12)'; ctx.fill();
        ctx.lineWidth = 2.5; ctx.strokeStyle = '#38bdf8'; ctx.setLineDash([6, 5]); ctx.stroke(); ctx.setLineDash([]);
        ctx.restore();
      }
      const ppct = Math.max(0, (g.partner.hp / g.partner.maxHp) * 100);
      ctx.fillStyle = '#07090f'; ctx.fillRect(g.partner.x - 42, g.partner.y - 68, 84, 10);
      ctx.fillStyle = g.partner.hp <= 0 ? '#64748b' : '#38bdf8'; ctx.fillRect(g.partner.x - 40, g.partner.y - 66, 80 * (ppct / 100), 6);
      drawNamePill(g.partner.x, g.partner.y + 44, `${g.partner.name} ${Math.round(ppct)}%`, '#38bdf8');
    }
    if (g.mistLurker && !(g.gloomSearch && !g.gloomSearch.found)) {
      const ml = g.mistLurker;
      ctx.save();
      ctx.beginPath(); ctx.arc(ml.x, ml.y, 44 + Math.sin(t * 3) * 3, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(148, 226, 213, 0.14)'; ctx.fill();
      ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(148, 226, 213, 0.45)'; ctx.setLineDash([5, 5]); ctx.stroke(); ctx.setLineDash([]);
      if (g.squad[2] && g.squad[3]) {
        // Subtle green healer-range tether confirming 120W Off-Tank stays within Healer range!
        ctx.beginPath(); ctx.moveTo(g.squad[3].x, g.squad[3].y); ctx.lineTo(g.squad[2].x, g.squad[2].y);
        ctx.strokeStyle = 'rgba(52, 211, 153, 0.48)'; ctx.lineWidth = 2.2; ctx.setLineDash([6, 5]); ctx.stroke(); ctx.setLineDash([]);
      }
      ctx.restore();
      if (Math.sin(t * 3.8) > 0.78 && g.squad[2]) {
        ctx.save();
        ctx.strokeStyle = 'rgba(226, 232, 240, 0.75)'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(ml.x + 18, ml.y - 4, 22, -0.7, 0.7); ctx.stroke();
        ctx.restore();
      }
      ctx.fillStyle = '#07090f'; ctx.fillRect(ml.x - 36, ml.y - 44, 72, 9);
      ctx.fillStyle = '#64748b'; ctx.fillRect(ml.x - 34, ml.y - 42, 68, 5);
      drawNamePill(ml.x, ml.y + 34, '🌫️ 浓雾潜伏者(120万·近距单拉保治疗)', '#94e2d5');
    }
    if (g.cfg.id === 'gloomlurker' && g.gloomSearch) {
      if (!g.gloomSearch.found && g.squad[1]) {
        drawFloorPill(g.squad[1].x, g.squad[1].y - 54, '🌫️ 坦克带队扫雾寻怪中...', '#5eead4');
      } else if (g.gloomSearch.found && g.gloomSearch.treeAnchor) {
        drawFloorPill(g.gloomSearch.treeAnchor.x, g.gloomSearch.treeAnchor.y - 44, `🌲 ${g.gloomSearch.treeAnchor.name} · 背靠防击退`, '#34d399');
      }
    }
    if (g.adds.length > 0) {
      const addTank = getDesignatedAddTank();
      const gatheredAdds = g.adds.filter((a) => !a.zeroTouch && a.type !== 'silken_tomb' && a.type !== 'bramble');
      if (addTank && gatheredAdds.length > 0) {
        ctx.save();
        ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 2.8; ctx.setLineDash([7, 5]);
        for (const ga of gatheredAdds.slice(0, 4)) {
          ctx.beginPath(); ctx.moveTo(addTank.x, addTank.y); ctx.lineTo(ga.x, ga.y); ctx.stroke();
        }
        ctx.setLineDash([]);
        ctx.restore();
        const tankTag = g.cfg.id === 'gloomlurker' ? '🛡️ 跟坦克找恐魔' : g.cfg.id === 'council' ? '🛡️ 远坦风筝聚树人' : '🛡️ 坦克接怪聚怪';
        drawFloorPill(addTank.x, addTank.y - 52, tankTag, '#38bdf8');
      }
    }
    if (g.whiteBear && (g.whiteBear.active || g.whiteBear.awakened)) {
      const wbX = g.whiteBear.active ? g.whiteBear.x : (g.boss.x - 76);
      const wbY = g.whiteBear.active ? g.whiteBear.y : (g.boss.y + 26);
      if (g.whiteBear.active) {
        ctx.fillStyle = '#07090f'; ctx.fillRect(wbX - 50, wbY - 62, 100, 12);
        ctx.fillStyle = '#2ee59d'; ctx.fillRect(wbX - 48, wbY - 60, 96 * (g.whiteBear.hp / 100), 8);
        drawNamePill(wbX, wbY + 46, `🐻 黑树枝捆缚白熊 · 奶满进P2: ${Math.round(g.whiteBear.hp)}% (左键帮奶)`, '#2ee59d');
      } else {
        drawNamePill(wbX, wbY + 40, '🐻 白熊阿拉罗(挣脱树枝·助战)', '#34d399');
      }
    }
    if (g.owl && g.owl.active) {
      drawNamePill(g.owl.x, g.owl.y + 38, '🦉 猫头鹰(风源)', '#bae6fd');
    }
    if (g.ghostBoss) {
      const pct = Math.max(40, Math.round((g.ghostBoss.hp / g.ghostBoss.maxHp) * 100));
      const tag = g.ghostFleeing
        ? '✨ 卡斯里斯 40% 血飞离战场!'
        : `👻 卡斯里斯幽灵 ${pct}%→40% (${Math.max(0, g.ghostBoss.windowTimer).toFixed(1)}s)`;
      drawNamePill(g.ghostBoss.x, g.ghostBoss.y + 48, tag, g.ghostFleeing ? '#c084fc' : '#38bdf8');
    }

    // Adds HP Bars, Rider Rage Buff Aura & Fixate Beams (3D adds rendered in scene3d!)
    for (const ad of g.adds) {
      if (ad.hiddenInFog) continue;
      if (ad.type === 'mist_horror' && Math.hypot(ad.x - g.boss.x, ad.y - g.boss.y) < 225) {
        ctx.save();
        ctx.beginPath(); ctx.arc(ad.x, ad.y, 125, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(74, 222, 128, 0.14)'; ctx.fill();
        ctx.lineWidth = 2.5; ctx.strokeStyle = '#4ade80'; ctx.setLineDash([7, 5]); ctx.stroke(); ctx.setLineDash([]);
        ctx.restore();
        drawFloorPill(ad.x, ad.y - 54, '⚠️ 离Boss太近AOE回血 · 坦克拉远中!', '#4ade80');
      }
      if (ad.type === 'moon_rider' && (ad.rageCast > 0 || ad.rageTimer > 0)) {
        const arming = ad.rageCast > 0;
        ctx.save();
        ctx.beginPath(); ctx.arc(ad.x, ad.y, ad.rageRadius || 115, 0, Math.PI * 2);
        ctx.fillStyle = arming ? 'rgba(251, 191, 36, 0.18)' : 'rgba(239, 68, 68, 0.24)'; ctx.fill();
        ctx.lineWidth = 4; ctx.strokeStyle = arming ? '#ffdf33' : '#ff3b5c';
        if (arming) ctx.setLineDash([8, 6]);
        ctx.stroke(); ctx.setLineDash([]);
        ctx.restore();
        const tk = ad.side === 'left' ? g.squad[1] : g.squad[2];
        if (tk) drawFloorPill(tk.x, tk.y - 46, '🛡️ 风筝月怒减压', '#7dd3fc');
        drawFloorPill(ad.x, ad.y - (ad.rageRadius || 115) - 6, arming ? `⚠️ 50% 读条【月神之怒】· 近战快撤 (${ad.rageCast.toFixed(1)}s)` : `🔥 月神之怒Buff · 坦克风筝/转火另一只! (${ad.rageTimer.toFixed(1)}s)`, '#ff3b5c');
      }
      if (ad.type === 'wild_spirit' && ad.fixateTarget) {
        const bc = ad.beamColor || '#ff3b5c';
        ctx.save();
        ctx.strokeStyle = bc; ctx.lineWidth = 7; ctx.globalAlpha = 0.42;
        ctx.beginPath(); ctx.moveTo(ad.x, ad.y); ctx.lineTo(ad.fixateTarget.x, ad.fixateTarget.y); ctx.stroke();
        ctx.globalAlpha = 0.95; ctx.lineWidth = 2.6; ctx.strokeStyle = '#ffffff'; ctx.setLineDash([10, 6]);
        ctx.beginPath(); ctx.moveTo(ad.x, ad.y); ctx.lineTo(ad.fixateTarget.x, ad.fixateTarget.y); ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      }
      const isElite = ad.type === 'moon_rider' || ad.type === 'claw_druid';
      const bw = isElite ? 68 : 48;
      ctx.fillStyle = '#07090f'; ctx.fillRect(ad.x - bw / 2, ad.y - (isElite ? 42 : 34), bw, isElite ? 10 : 8);
      ctx.fillStyle = ad.rageTimer > 0 ? '#f43f5e' : ad.type === 'moon_rider' ? '#38bdf8' : '#ff595e';
      ctx.fillRect(ad.x - bw / 2 + 2, ad.y - (isElite ? 40 : 32), (bw - 4) * Math.max(0, ad.hp / ad.maxHp), isElite ? 6 : 4);
      const pctTxt = isElite ? ` ${Math.max(0, Math.round((ad.hp / ad.maxHp) * 100))}%` : '';
      drawNamePill(ad.x, ad.y + (isElite ? 30 : 24), ad.casting ? `⚡[Q断] ${ad.name}` : `${ad.name}${pctTxt}`, ad.zeroTouch || ad.rageTimer > 0 ? '#ff3b5c' : ad.type === 'moon_rider' ? '#7dd3fc' : '#ffdf33');
    }

    // Dash Afterimages (Golden trail rings)
    for (const ai of g.afterimages) {
      ctx.save(); ctx.globalAlpha = Math.max(0, ai.life * 2.0);
      ctx.beginPath(); ctx.ellipse(ai.x, ai.y, 18, 9, 0, 0, Math.PI * 2);
      ctx.strokeStyle = '#ffdf33'; ctx.lineWidth = 3; ctx.stroke();
      ctx.restore();
    }

    // Anara Tank 20-yd Bomb Ring & Bulwark Stop-DPS Shield Overlays + Player Hold-DPS Pill!
    if (g.anaraTankFire && g.anaraTankFire.tank) {
      const af = g.anaraTankFire;
      const ft = af.tank;
      const col = af.mode === 'umbral' ? '#c084fc' : '#38bdf8';
      ctx.save();
      ctx.beginPath(); ctx.arc(ft.x, ft.y, af.radius, 0, Math.PI * 2);
      ctx.fillStyle = af.mode === 'umbral' ? 'rgba(192, 132, 252, 0.16)' : 'rgba(56, 189, 248, 0.16)';
      ctx.fill();
      ctx.lineWidth = 3.5; ctx.strokeStyle = af.timer < 1.2 ? '#ff3b5c' : col;
      ctx.setLineDash([10, 6]); ctx.lineDashOffset = -t * 60; ctx.stroke(); ctx.setLineDash([]);
      ctx.restore();
      drawFloorPill(ft.x, ft.y - af.radius - 14, `🔥 ${af.name} ${af.timer.toFixed(1)}s · 远离20码!`, '#ff3b5c');
    }
    if (g.anaraBulwark && g.anaraBulwark.timer > 0) {
      const ab = g.anaraBulwark;
      const col = ab.mode === 'umbral' ? '#c084fc' : '#38bdf8';
      ctx.save();
      ctx.beginPath(); ctx.arc(g.boss.x, g.boss.y, 58 + Math.sin(t * 12) * 4, 0, Math.PI * 2);
      ctx.fillStyle = ab.mode === 'umbral' ? 'rgba(192, 132, 252, 0.28)' : 'rgba(56, 189, 248, 0.28)';
      ctx.fill();
      ctx.lineWidth = 4.5; ctx.strokeStyle = col; ctx.stroke();
      ctx.textAlign = 'center';
      ctx.font = '900 32px "Microsoft YaHei", sans-serif';
      ctx.lineWidth = 6; ctx.strokeStyle = '#07090f';
      const bTxt = g.playerHoldDps ? `✋ 已停手！等待壁垒结束 (${ab.timer.toFixed(1)}s)` : `🛡️ ${ab.name} · 快按 [X] 停手！(${ab.timer.toFixed(1)}s)`;
      ctx.strokeText(bTxt, CX, CY - 142);
      ctx.fillStyle = g.playerHoldDps ? '#2ee59d' : '#ff3b5c';
      ctx.fillText(bTxt, CX, CY - 142);
      ctx.restore();
    }
    if (g.playerHoldDps && g.squad[0]) {
      drawFloorPill(g.squad[0].x, g.squad[0].y - 68, '✋ 已停手 ([X]恢复)', '#2ee59d');
    }
    // Barrow Deeps Overlays: Frigid Squall pull ring, Spider Fixate tether, Del'lynar Arcane Orb Soak circles, Well of Sorrow Stacks!
    if (g.bdSquall) {
      const sr = g.bdSquall.slamRadius || 155;
      ctx.save();
      ctx.beginPath(); ctx.arc(g.boss.x, g.boss.y, sr, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(56, 189, 248, 0.18)'; ctx.fill();
      ctx.lineWidth = 3.5; ctx.strokeStyle = '#ff3b5c';
      ctx.setLineDash([10, 6]); ctx.lineDashOffset = t * 80; ctx.stroke(); ctx.setLineDash([]);
      ctx.restore();
      drawFloorPill(g.boss.x, g.boss.y - sr - 14, `🌪️ 刺骨寒风拉人(${g.bdSquall.timer.toFixed(1)}s) · 逆风跑出红圈!`, '#ff3b5c');
    }
    if (g.bdFixate && g.partner && g.squad[0]) {
      ctx.save();
      ctx.strokeStyle = '#ff3b5c'; ctx.lineWidth = 3.5; ctx.setLineDash([8, 6]); ctx.lineDashOffset = -t * 70;
      ctx.beginPath(); ctx.moveTo(g.partner.x, g.partner.y); ctx.lineTo(g.squad[0].x, g.squad[0].y); ctx.stroke();
      ctx.setLineDash([]); ctx.restore();
      drawFloorPill(g.partner.x, g.partner.y - 54, `🕷️ 盯人追击(${g.bdFixate.timer.toFixed(1)}s) · 绕外圈风筝!`, '#ff3b5c');
    }
    for (const ob of g.bdOrbs) {
      const hasVuln = g.squad[0] && g.squad[0].debuffs.some((d) => d.kind === 'arcane_vuln');
      const col = hasVuln ? '#ff3b5c' : '#38bdf8';
      ctx.save();
      ctx.beginPath(); ctx.arc(ob.x, ob.y, ob.radius, 0, Math.PI * 2);
      ctx.fillStyle = hasVuln ? 'rgba(255, 59, 92, 0.18)' : 'rgba(56, 189, 248, 0.24)'; ctx.fill();
      ctx.lineWidth = 4; ctx.strokeStyle = col; ctx.stroke();
      const prog = 1 - ob.timer / Math.max(0.1, ob.maxDur);
      ctx.beginPath(); ctx.arc(ob.x, ob.y, ob.radius * Math.max(0.1, prog), 0, Math.PI * 2);
      ctx.fillStyle = hasVuln ? 'rgba(255, 59, 92, 0.35)' : 'rgba(56, 189, 248, 0.42)'; ctx.fill();
      ctx.restore();
      drawFloorPill(ob.x, ob.y - ob.radius - 14, hasVuln ? `🚫 带易伤别进圈! (${ob.timer.toFixed(1)}s)` : `🔮 进圈分摊奥术宝珠! (${ob.timer.toFixed(1)}s)`, col);
    }
    if (g.bdPower && g.squad[0]) {
      const st = g.bdPower.stacks || 0;
      drawFloorPill(g.squad[0].x, g.squad[0].y - 68, `⚡ 压倒之力 ${st}/${g.bdPower.maxStacks}层${st >= 4 ? ' · 快踩绿水!' : ''}`, st >= 5 ? '#ff3b5c' : st >= 3 ? '#fbbf24' : '#38bdf8');
    }
    // Onyxia Whelp Egg Caves (Left/Right walls) & Iconic Full-Arena Deep Breath Fire Corridor!
    if (g.cfg.id === 'onyxia') {
      ctx.save();
      for (const side of [-1, 1]) {
        const ex = CX + side * (ARX - 42), ey = CY;
        ctx.beginPath(); ctx.ellipse(ex, ey, 36, 98, 0, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(249, 115, 22, 0.14)'; ctx.fill();
        ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(251, 146, 60, 0.65)'; ctx.setLineDash([6, 5]); ctx.stroke(); ctx.setLineDash([]);
        ctx.fillStyle = '#fdba74'; ctx.font = 'bold 11px "Microsoft YaHei"'; ctx.textAlign = 'center';
        ctx.fillText(side < 0 ? '🥚 左龙蛋穴' : '🥚 右龙蛋穴', ex, ey + 4);
      }
      ctx.restore();
      if (g.onyxiaBreath) {
        const ob = g.onyxiaBreath;
        const ang = Math.atan2(ob.ey - ob.sy, ob.ex - ob.sx);
        const len = Math.hypot(ob.ex - ob.sx, ob.ey - ob.sy);
        const prog = 1 - ob.timer / Math.max(0.1, ob.maxDur);
        ctx.save();
        ctx.translate(ob.sx, ob.sy);
        ctx.rotate(ang);
        ctx.fillStyle = `rgba(249, 115, 22, ${(0.20 + prog * 0.42).toFixed(2)})`;
        ctx.fillRect(0, -ob.width / 2, len, ob.width);
        ctx.lineWidth = 4; ctx.strokeStyle = ob.timer < 1.0 ? '#ff3b5c' : '#ffdf33';
        ctx.setLineDash([14, 8]); ctx.lineDashOffset = -t * 95;
        ctx.strokeRect(0, -ob.width / 2, len, ob.width);
        ctx.setLineDash([]);
        ctx.restore();
        ctx.save();
        ctx.textAlign = 'center';
        ctx.font = '900 32px "Microsoft YaHei", sans-serif';
        ctx.lineWidth = 6; ctx.strokeStyle = '#07090f';
        ctx.strokeText(`🔥 奥妮克希亚深深地吸了一口气…… (${ob.timer.toFixed(1)}s) 垂直跑离火道!`, CX, CY - 142);
        ctx.fillStyle = '#ffdf33';
        ctx.fillText(`🔥 奥妮克希亚深深地吸了一口气…… (${ob.timer.toFixed(1)}s) 垂直跑离火道!`, CX, CY - 142);
        ctx.restore();
      }
    }

    // Optimal Squad (3D Heroes in 3D mode, Y-sorted 2.5D fallback otherwise!)
    const sortedSquad = g.squad.slice().sort((a, b) => a.y - b.y);
    for (const u of sortedSquad) {
      const bomb = u.debuffs.find((d) => d.kind === 'spread_bomb' || d.kind === 'edge_dispel' || d.kind === 'soul_rip');
      if (bomb) {
        if (bomb.kind === 'soul_rip') {
          // Authentic WoW Kathris Soul Rip: swirling glowing VIOLET energy ribbons orbiting tightly around the hero!
          const urg = 1 - Math.max(0, Math.min(1, bomb.dur / Math.max(0.1, bomb.maxDur)));
          const spin = t * (5.2 + urg * 8.0) + (u.seed || 0);
          ctx.save();
          // Faint ground footprint preview so player knows exact drop size
          ctx.beginPath(); ctx.ellipse(u.x, u.y + 8, 28, 17, 0, 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(126, 34, 206, 0.14)'; ctx.fill();
          ctx.lineWidth = 1.6; ctx.strokeStyle = 'rgba(192, 132, 252, 0.45)'; ctx.stroke();
          // 3 swirling luminous purple energy lines wrapping around the body!
          for (let ri = 0; ri < 3; ri++) {
            const ang = spin * (ri === 1 ? -1.25 : 1.0 + ri * 0.25) + ri * 2.1;
            const cyOff = -4 - ri * 8 + Math.sin(spin + ri) * 3;
            const rx = 24 + ri * 4, ry = 10 + ri * 2;
            ctx.save();
            ctx.translate(u.x, u.y + cyOff);
            ctx.rotate(ri === 1 ? -0.32 : 0.28);
            ctx.beginPath();
            ctx.ellipse(0, 0, rx, ry, 0, ang, ang + Math.PI * 1.38);
            ctx.strokeStyle = ri === 2 ? '#f5d0fe' : ri === 1 ? '#c084fc' : '#9333ea';
            ctx.lineWidth = ri === 2 ? 2.4 : 3.4;
            ctx.lineCap = 'round';
            ctx.shadowColor = '#c084fc';
            ctx.shadowBlur = 10;
            ctx.stroke();
            ctx.restore();
          }
          if (u.isPlayer) {
            ctx.font = '900 13px Consolas, "Microsoft YaHei"';
            ctx.textAlign = 'center';
            ctx.fillStyle = '#07090f';
            ctx.fillText(`放圈 ${bomb.dur.toFixed(1)}s`, u.x + 1, u.y - 45);
            ctx.fillStyle = bomb.dur < 1.2 ? '#ff3b5c' : '#f0abfc';
            ctx.fillText(`放圈 ${bomb.dur.toFixed(1)}s`, u.x, u.y - 46);
          }
          ctx.restore();
        } else {
          if (bomb.visualRadius && bomb.visualRadius > bomb.radius) {
            ctx.beginPath(); ctx.arc(u.x, u.y, bomb.visualRadius, 0, Math.PI * 2);
            ctx.fillStyle = 'rgba(255,223,51,0.08)'; ctx.fill();
            ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(255,223,51,0.35)'; ctx.stroke();
          }
          ctx.beginPath(); ctx.arc(u.x, u.y, bomb.radius || 55, 0, Math.PI * 2);
          ctx.fillStyle = bomb.kind === 'spread_bomb' ? 'rgba(255,223,51,0.2)' : 'rgba(192,132,252,0.22)'; ctx.fill();
          ctx.lineWidth = 3; ctx.strokeStyle = bomb.kind === 'spread_bomb' ? '#ffdf33' : '#c084fc';
          ctx.setLineDash([6, 4]); ctx.stroke(); ctx.setLineDash([]);
        }
      }
      if (u.debuffs.some((d) => d.dispellable)) {
        ctx.beginPath(); ctx.arc(u.x, u.y, 26, 0, Math.PI * 2);
        ctx.lineWidth = 3; ctx.strokeStyle = u.debuffs.some((d) => d.kind === 'edge_dispel') ? '#ffdf33' : '#c084fc'; ctx.stroke();
      }

      // Playable Hero Contour Beacon + Class Tag + WoW Melee Hitbox Range Ring!
      if (u.isPlayer) {
        const isShaman = u.spec === 'melee';
        // Crisp 2D Luminous Contour Aura reinforcing the 3D inverted-hull silhouette highlight!
        ctx.save();
        ctx.beginPath();
        ctx.ellipse(u.x, u.y + 4, 24 + Math.sin(t * 7) * 1.8, 13 + Math.sin(t * 7) * 1.0, 0, 0, Math.PI * 2);
        ctx.strokeStyle = isShaman ? 'rgba(92, 225, 255, 0.88)' : 'rgba(216, 150, 255, 0.88)';
        ctx.lineWidth = 2.6;
        ctx.shadowColor = isShaman ? '#38bdf8' : '#c084fc';
        ctx.shadowBlur = 12;
        ctx.stroke();
        ctx.restore();

        if (isShaman && u.meleeTarget && u.meleeTarget.ent && !u.meleeTarget.ent.hiddenInFog && !(g.cfg.id === 'gloomlurker' && g.gloomSearch && !g.gloomSearch.found)) {
          const te = u.meleeTarget.ent;
          const mr = u.meleeReach || 112;
          ctx.save();
          ctx.beginPath();
          ctx.arc(te.x, te.y, mr, 0, Math.PI * 2);
          if (u.inMeleeRange) {
            ctx.strokeStyle = 'rgba(56, 189, 248, 0.62)';
            ctx.lineWidth = 2.4;
            ctx.stroke();
          } else {
            ctx.strokeStyle = 'rgba(251, 113, 133, 0.58)';
            ctx.lineWidth = 2.2;
            ctx.setLineDash([7, 5]);
            ctx.stroke();
            ctx.setLineDash([]);
            const ta = Math.atan2(te.y - u.y, te.x - u.x);
            const cx2 = u.x + Math.cos(ta) * 30, cy2 = u.y + Math.sin(ta) * 30;
            ctx.translate(cx2, cy2);
            ctx.rotate(ta);
            ctx.beginPath();
            ctx.moveTo(9, 0); ctx.lineTo(-4, -5); ctx.lineTo(-2, 0); ctx.lineTo(-4, 5); ctx.closePath();
            ctx.fillStyle = '#38bdf8';
            ctx.fill();
          }
          ctx.restore();
        }
        const pTagName = getDisplayName();
        const tagTxt = isShaman
          ? (u.inMeleeRange ? `⚡ ${pTagName}` : (u.meleeTarget && u.meleeTarget.ent ? '⚡ 靠近近身' : `⚡ ${pTagName}`))
          : `🔮 ${pTagName}`;
        const tagCol = isShaman
          ? ((!u.inMeleeRange && u.meleeTarget && u.meleeTarget.ent) ? '#fda4af' : '#7dd3fc')
          : '#e9d5ff';
        ctx.font = '900 11px "Microsoft YaHei"'; ctx.textAlign = 'center';
        ctx.fillStyle = '#07090f'; ctx.fillText(tagTxt, u.x + 1, u.y + 34);
        ctx.fillStyle = tagCol; ctx.fillText(tagTxt, u.x, u.y + 33);
      }

      if (u.debuffs.length > 0 || u.fearTimer > 0) {
        ctx.textAlign = 'center';
        ctx.font = '16px serif'; ctx.fillText(u.fearTimer > 0 ? '😱' : u.debuffs[0].icon, u.x, u.y - 34);
      }
    }

    // Authentic WoW Class Spell VFX Overlays: Warlock Chaos Bolt & Incinerate Trails + Enhancement Shaman Chain Lightning!
    for (const b of g.bubbles) {
      if (!b.spellKind) continue;
      ctx.save();
      if (b.trail && b.trail.length > 1) {
        ctx.beginPath();
        ctx.moveTo(b.trail[0].x, b.trail[0].y);
        for (let ti = 1; ti < b.trail.length; ti++) ctx.lineTo(b.trail[ti].x, b.trail[ti].y);
        if (b.spellKind === 'chaos_bolt') {
          ctx.strokeStyle = 'rgba(168, 85, 247, 0.72)'; ctx.lineWidth = 11; ctx.lineCap = 'round';
          ctx.shadowColor = '#22c55e'; ctx.shadowBlur = 16; ctx.stroke();
          ctx.strokeStyle = 'rgba(74, 222, 128, 0.92)'; ctx.lineWidth = 5; ctx.stroke();
          // Blazing fel-emerald Chaos Bolt dragon-head core!
          ctx.beginPath(); ctx.arc(b.x, b.y, 10.5, 0, Math.PI * 2);
          ctx.fillStyle = '#22c55e'; ctx.fill();
          ctx.beginPath(); ctx.arc(b.x, b.y, 5.5, 0, Math.PI * 2);
          ctx.fillStyle = '#ecfccb'; ctx.fill();
        } else if (b.spellKind === 'incinerate') {
          ctx.strokeStyle = 'rgba(234, 88, 12, 0.78)'; ctx.lineWidth = 7; ctx.lineCap = 'round';
          ctx.shadowColor = '#f97316'; ctx.shadowBlur = 10; ctx.stroke();
          ctx.strokeStyle = 'rgba(254, 240, 138, 0.92)'; ctx.lineWidth = 2.6; ctx.stroke();
          ctx.beginPath(); ctx.arc(b.x, b.y, 6, 0, Math.PI * 2);
          ctx.fillStyle = '#fde047'; ctx.fill();
        }
      }
      ctx.restore();
    }
    for (const lb of g.lightningBolts) {
      const a = Math.max(0, lb.life / lb.maxLife);
      ctx.save();
      ctx.globalAlpha = a;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      for (let pi = 0; pi < lb.points.length - 1; pi++) {
        const p0 = lb.points[pi], p1 = lb.points[pi + 1];
        const segs = 6;
        const dx = p1.x - p0.x, dy = p1.y - p0.y;
        const len = Math.hypot(dx, dy) || 1;
        const px = -dy / len, py = dx / len;
        ctx.beginPath();
        ctx.moveTo(p0.x, p0.y);
        for (let s = 1; s < segs; s++) {
          const f = s / segs;
          const jitter = Math.sin(t * 55 + pi * 9 + s * 3.7) * 14;
          ctx.lineTo(p0.x + dx * f + px * jitter, p0.y + dy * f + py * jitter);
        }
        ctx.lineTo(p1.x, p1.y);
        ctx.strokeStyle = '#0ea5e9'; ctx.lineWidth = 7;
        ctx.shadowColor = '#38bdf8'; ctx.shadowBlur = 14; ctx.stroke();
        ctx.strokeStyle = '#e0f2fe'; ctx.lineWidth = 2.5; ctx.stroke();
      }
      ctx.restore();
    }

    // Particles (3D auto-attack bubbles are rendered in scene3d!)
    for (const pt of g.particles) {
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = pt.color; ctx.fillRect(Math.round(pt.x), Math.round(pt.y), pt.size, pt.size);
    }
    ctx.globalAlpha = 1;

    // Gloomlurker 23yd Mist Fog (thicker during opening fog search, atmospheric during combat!) + Method 8 World Markers Octagon
    if (g.cfg.fogRadius) {
      const p = g.squad[0];
      const searching = !!(g.gloomSearch && !g.gloomSearch.found);
      const grad = ctx.createRadialGradient(p.x, p.y, searching ? 160 : 175, p.x, p.y, searching ? 275 : 330);
      grad.addColorStop(0, 'rgba(10,30,36,0)');
      grad.addColorStop(1, searching ? 'rgba(10,30,36,0.74)' : 'rgba(12,34,38,0.44)');
      ctx.fillStyle = grad; ctx.fillRect(0, 0, W, H);
      ctx.save();
      ctx.beginPath(); ctx.arc(p.x, p.y, 175, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(148,226,213,0.32)'; ctx.lineWidth = 2; ctx.setLineDash([8, 6]); ctx.stroke(); ctx.setLineDash([]);
      ctx.restore();

      if (g.octagonMarkers.length === 8 && showGuideMap) {
        ctx.save();
        ctx.strokeStyle = 'rgba(255,255,255,0.48)'; ctx.lineWidth = 3; ctx.setLineDash([12, 8]);
        ctx.beginPath();
        g.octagonMarkers.forEach((m, idx) => {
          if (idx === 0) ctx.moveTo(m.x, m.y);
          else ctx.lineTo(m.x, m.y);
        });
        ctx.closePath(); ctx.stroke(); ctx.setLineDash([]);
        for (const m of g.octagonMarkers) {
          ctx.beginPath(); ctx.arc(m.x, m.y, 18, 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(11,14,22,0.92)'; ctx.fill();
          ctx.lineWidth = 2.5; ctx.strokeStyle = m.col; ctx.stroke();
          ctx.font = '18px serif'; ctx.textAlign = 'center';
          ctx.fillText(m.icon, m.x, m.y + 6);
        }
        ctx.restore();
      }
      for (const ad of g.adds) {
        if (Math.hypot(ad.x - p.x, ad.y - p.y) > 155) {
          const a = Math.atan2(ad.y - p.y, ad.x - p.x);
          ctx.fillStyle = '#ffdf33'; ctx.font = 'bold 14px "Microsoft YaHei"'; ctx.textAlign = 'center';
          ctx.fillText(ad.hiddenInFog ? '🌫️ 紧跟带路坦克进雾找恐魔 ->' : `📍 跟坦克去 ${ad.markerName || '中圈'} 杀恐魔 ->`, p.x + Math.cos(a) * 145, p.y + Math.sin(a) * 145);
        }
      }
    }

    for (const fl of g.floats) {
      ctx.save(); ctx.globalAlpha = Math.max(0, fl.life / fl.maxLife);
      ctx.font = `900 ${fl.size}px "Microsoft YaHei", Consolas, sans-serif`; ctx.textAlign = 'center';
      ctx.fillStyle = '#07090f'; ctx.fillText(fl.text, Math.round(fl.x) + 2, Math.round(fl.y) + 2);
      ctx.fillStyle = fl.color; ctx.fillText(fl.text, Math.round(fl.x), Math.round(fl.y));
      ctx.restore();
    }
    ctx.restore();
    drawScreenFx();
  }

  function drawNamePill(x, y, text, color) {
    ctx.save();
    ctx.font = 'bold 12px "Microsoft YaHei"'; ctx.textAlign = 'center';
    const w = ctx.measureText(text).width + 12;
    const lx = Math.round(x - w / 2), ly = Math.round(y);
    ctx.fillStyle = 'rgba(7,9,15,0.88)'; ctx.fillRect(lx, ly, w, 18);
    ctx.strokeStyle = color; ctx.lineWidth = 1.5; ctx.strokeRect(lx, ly, w, 18);
    ctx.fillStyle = color; ctx.fillText(text, x, ly + 13);
    ctx.restore();
  }

  function syncHud() {
    if (!g) return;
    const cfg = g.cfg;
    // Build Separate Individual Boss HP Bars for ALL Multi-Boss Encounters!
    let multiBars = null;
    if (g.battalionTrio.length === 3) {
      multiBars = g.battalionTrio.map((tb) => {
        const pct = Math.max(0, (tb.hp / tb.maxHp) * 100);
        const isDead = tb.state === 'dead' || tb.hp <= 0;
        const isAct = tb.state === 'active';
        const isWake = tb.state === 'waking';
        const isSh = isAct && g.boss.shielded;
        const fillCls = isDead ? 'slate' : isSh ? 'blue' : isAct ? 'red' : isWake ? 'amber' : 'purple';
        const cls = isSh ? 'shielded' : (isAct || isWake) ? 'active' : '';
        const st = isDead ? '☠️' : isSh ? '🛡️护盾' : isAct ? '⚔️' : isWake ? '⚡坦接' : '💤无敌';
        return { name: `${st}${tb.name}`, pct, fillCls, cls };
      });
    } else if (cfg.hasCouncilFour) {
      multiBars = g.councilNodes.map((cn) => {
        const pct = Math.max(0, (cn.hp / cn.maxHp) * 100);
        const hasBark = cn.barkskinTimer > 0;
        return { name: hasBark ? `🛡️${cn.shortName}(-75%树皮)` : cn.shortName, pct, fillCls: cn.hp <= 0 ? 'slate' : hasBark ? 'amber' : 'red', cls: hasBark ? 'shielded' : cn.hp > 0 ? 'active' : '' };
      });
    } else if (cfg.hasDualBoss && g.partner) {
      const sharedPct = Math.max(0, (g.boss.hp / g.boss.maxHp) * 100);
      multiBars = [
        { name: `⚔️${cfg.cnName.split('（')[0].split('&')[0].trim()} (共享血池)`, pct: sharedPct, fillCls: 'red', cls: 'active' },
        { name: `🕸️${g.partner.name} (共享血池)`, pct: sharedPct, fillCls: 'purple', cls: 'active' }
      ];
    } else if (cfg.id === 'sylvestris' && g.partner) {
      const sharedPct = Math.max(0, (g.boss.hp / g.boss.maxHp) * 100);
      if (g.partner.mounted) {
        multiBars = [
          { name: '🦅🏹希尔维斯翠丝 · 骑乘风暴怨灵 (P3合体)', pct: sharedPct, fillCls: 'blue', cls: 'active' }
        ];
      } else {
        multiBars = [
          { name: g.boss.shielded ? '🛡️希尔维斯翠丝(100%减伤·共享血)' : '🏹希尔维斯翠丝(共享血量)', pct: sharedPct, fillCls: g.boss.shielded ? 'blue' : 'red', cls: g.boss.shielded ? 'shielded' : 'active' },
          { name: g.partner.inSky ? '🦅风暴怨灵(天上盘旋·共享血)' : '⚡风暴怨灵(共享血量)', pct: sharedPct, fillCls: g.partner.inSky ? 'slate' : 'blue', cls: g.partner.inSky ? '' : 'active' }
        ];
      }
    } else if (cfg.id === 'gharalis') {
      const cPct = Math.max(0, (g.boss.hp / g.boss.maxHp) * 100);
      const gHp = g.ghostBoss ? g.ghostBoss.hp : g.gharalisGhostHp;
      const gPct = Math.max(40, (gHp / g.gharalisGhostMaxHp) * 100);
      const crocName = g.ghostBoss
        ? '☠️加拉里斯(倒地休眠)'
        : g.gharalisUnstable > 0
        ? `🐊加拉里斯(第${g.gharalisCycle}轮·+${g.gharalisUnstable * 20}%易伤)`
        : `🐊深渊者加拉里斯(第${g.gharalisCycle}轮)`;
      const ghostName = g.ghostFleeing
        ? '✨卡斯里斯(40%飞离!)'
        : g.ghostBoss
        ? `👻卡斯里斯幽灵(${Math.max(0, g.ghostBoss.windowTimer).toFixed(1)}s回体)`
        : '👻卡斯里斯(潜伏体中·目标40%)';
      multiBars = [
        { name: crocName, pct: cPct, fillCls: g.ghostBoss ? 'slate' : 'red', cls: g.ghostBoss ? '' : 'active' },
        { name: ghostName, pct: gPct, fillCls: g.ghostBoss ? 'purple' : 'blue', cls: g.ghostBoss ? 'active' : 'shielded', markerLeft: 40 }
      ];
    } else if (cfg.id === 'minderel' && g.whiteBear && g.whiteBear.active) {
      const rL = g.adds.find((a) => a.type === 'moon_rider' && a.side === 'left');
      const rR = g.adds.find((a) => a.type === 'moon_rider' && a.side === 'right');
      multiBars = [
        { name: '🐻白熊阿拉罗(奶满进P2)', pct: Math.min(100, g.whiteBear.hp), fillCls: 'green', cls: 'active' },
        { name: rL ? ((rL.rageCast > 0 || rL.rageTimer > 0) ? '🔥左骑兵(50%月怒风筝!)' : '🌙左·月光骑兵') : '☠️左·月光骑兵(已杀)', pct: rL ? Math.max(0, (rL.hp / rL.maxHp) * 100) : 0, fillCls: rL ? ((rL.rageCast > 0 || rL.rageTimer > 0) ? 'red' : 'amber') : 'slate', cls: rL ? 'active' : '' },
        { name: rR ? ((rR.rageCast > 0 || rR.rageTimer > 0) ? '🔥右骑兵(50%月怒风筝!)' : '🌙右·月光骑兵') : '☠️右·月光骑兵(已杀)', pct: rR ? Math.max(0, (rR.hp / rR.maxHp) * 100) : 0, fillCls: rR ? ((rR.rageCast > 0 || rR.rageTimer > 0) ? 'red' : 'amber') : 'slate', cls: rR ? 'active' : '' },
        { name: '🛡️长者敏德雷尔(P1无敌)', pct: 100, fillCls: 'blue', cls: 'shielded' }
      ];
    }

    if (multiBars && hudMultiBossWrapEl && hudSingleBossWrapEl) {
      hudSingleBossWrapEl.classList.add('hidden');
      hudMultiBossWrapEl.classList.remove('hidden');
      hudMultiBossWrapEl.className = `multi-boss-bars cols-${multiBars.length}`;
      hudMultiBossWrapEl.innerHTML = multiBars
        .map((mb) => `<div class="mb-track ${mb.cls}"><div class="pixel-fill ${mb.fillCls}" style="width:${mb.pct.toFixed(1)}%"></div>${mb.markerLeft ? `<div class="hp-threshold" style="left:${mb.markerLeft}%"></div>` : ''}<span class="track-text">${mb.name} ${mb.pct.toFixed(1)}%</span></div>`)
        .join('');
    } else {
      if (hudSingleBossWrapEl) hudSingleBossWrapEl.classList.remove('hidden');
      if (hudMultiBossWrapEl) hudMultiBossWrapEl.classList.add('hidden');
      const hpPct = Math.max(cfg.winHpPct ?? 0, (g.boss.hp / g.boss.maxHp) * 100);
      hudBossHpFillEl.style.width = `${hpPct}%`;
      hudBossHpTextEl.textContent = `${hpPct.toFixed(1)}%${cfg.winHpPct > 0 ? ` (泡泡压至 ${cfg.winHpPct}% 过关)` : ''}${g.hasteBuffTimer > 0 ? ' · ⚡+15%急速!' : ''}${g.raidDpsPenaltyTimer > 0 ? ` · 📉差位紫水(-45%团伤 ${g.raidDpsPenaltyTimer.toFixed(0)}s)` : ''}${g.boss.vulnTimer > 0 ? ' · 🔥200%易伤!' : ''}`;
    }
    hudPhasePillEl.textContent = g.phaseLabel;

    // Dynamic QTE Prompt: ONLY appears when Interrupt [Q] or Dispel [E] is needed!
    if (qteOverlayEl) {
      const qtes = [];
      const intCast = (g.boss.cast && g.boss.cast.interruptible) ? g.boss.cast : (g.adds.find((a) => a.casting)?.casting || null);
      if (intCast) {
        const rem = Math.max(0, intCast.dur - intCast.elapsed);
        const pct = Math.max(0, Math.min(100, (rem / Math.max(0.1, intCast.dur)) * 100));
        qtes.push(`<button class="qte-btn interrupt" data-qte="contextQ"><span class="qte-key">Q</span><span class="qte-meta"><strong>⚡ QTE 立刻打断！</strong><span>${intCast.name} · 剩 ${rem.toFixed(1)}s</span></span><div class="qte-bar" style="width:${pct.toFixed(1)}%"></div></button>`);
      }
      const dispDeb = g.squad[0].debuffs.find((d) => d.dispellable);
      if (dispDeb) {
        const pct = Math.max(0, Math.min(100, (dispDeb.dur / Math.max(0.1, dispDeb.maxDur)) * 100));
        qtes.push(`<button class="qte-btn dispel" data-qte="dispel"><span class="qte-key">E</span><span class="qte-meta"><strong>🧼 QTE 驱散！</strong><span>${dispDeb.name} · 剩 ${dispDeb.dur.toFixed(1)}s</span></span><div class="qte-bar" style="width:${pct.toFixed(1)}%"></div></button>`);
      }
      if (qtes.length > 0) {
        qteOverlayEl.innerHTML = qtes.join('');
        qteOverlayEl.classList.remove('hidden');
        qteOverlayEl.querySelectorAll('.qte-btn').forEach((btn) => {
          btn.onclick = () => triggerAction(btn.dataset.qte);
        });
      } else if (!qteOverlayEl.classList.contains('hidden')) {
        qteOverlayEl.innerHTML = '';
        qteOverlayEl.classList.add('hidden');
      }
    }

    const pa = [];
    for (const d of g.squad[0].debuffs) {
      pa.push(`<div class="pa-badge ${d.kind === 'wash_water' ? 'water' : d.kind === 'dispel' ? 'info' : ''}"><div class="pa-sq">${d.icon}<span class="pa-cnt">${Math.ceil(d.dur)}</span></div><div class="pa-info"><strong>${d.name}</strong><span>${d.advice || ''}</span></div></div>`);
    }
    if (g.waterBoilTimer > 0) {
      pa.push(`<div class="pa-badge"><div class="pa-sq">🔥<span class="pa-cnt">${Math.ceil(g.waterBoilTimer)}</span></div><div class="pa-info"><strong>池水沸腾中!</strong><span>严禁下水，等变蓝再洗毒!</span></div></div>`);
    }
    if (g.hasteBuffTimer > 0) {
      pa.push(`<div class="pa-badge info"><div class="pa-sq">⚡<span class="pa-cnt">${Math.ceil(g.hasteBuffTimer)}</span></div><div class="pa-info"><strong>梦境涌动(+15%急速)</strong><span>泡泡射速提升，准备爆发压血!</span></div></div>`);
    }
    paOverlayEl.innerHTML = pa.join('');

    const scoreEl = document.getElementById('hudScore');
    if (scoreEl) scoreEl.textContent = g.score || 0;

    // Live Right-Side WoW Details! DPS Damage Meter
    const dpsListEl = document.getElementById('dpsList');
    const dpsTotalEl = document.getElementById('dpsTotalVal');
    const dpsBreakEl = document.getElementById('dpsBreakdown');
    const dpsHeadSpan = document.querySelector('#dpsMeterPanel .dps-head span');
    if (dpsHeadSpan) dpsHeadSpan.textContent = `⚔️ DPS 统计 · ${g.squad.length}人团`;
    if (dpsListEl) {
      const dur = Math.max(1, g.combatTime || g.elapsed || 1);
      const rows = g.squad
        .filter((u) => u.role !== 'healer' || (g.dpsMeter[u.id] || 0) > 0)
        .map((u) => {
          const dmg = g.dpsMeter[u.id] || 0;
          const col = u.isPlayer
            ? (u.spec === 'melee' ? '#0070dd' : '#9333ea')
            : u.role === 'tank' ? '#2563eb'
            : u.role === 'healer' ? '#10b981'
            : u.subRole === 'melee' ? '#e11d48' : '#ea580c';
          return { id: u.id, name: u.name, dmg, dps: Math.round(dmg / dur), col, isPlayer: u.isPlayer };
        })
        .sort((a, b) => b.dmg - a.dmg);
      const totalDmg = rows.reduce((s, r) => s + r.dmg, 0);
      const topDmg = Math.max(1, rows[0] ? rows[0].dmg : 1);
      if (dpsTotalEl) dpsTotalEl.textContent = `${Math.round(totalDmg / dur)} /s`;
      let shown = rows.slice(0, 7);
      if (!shown.some((r) => r.isPlayer)) {
        const pRow = rows.find((r) => r.isPlayer);
        if (pRow) shown = shown.slice(0, 6).concat(pRow);
      }
      dpsListEl.innerHTML = shown.map((r, idx) => {
        const w = totalDmg > 0 ? Math.max(4, Math.round((r.dmg / topDmg) * 100)) : 0;
        const share = totalDmg > 0 ? Math.round((r.dmg / totalDmg) * 100) : 0;
        return `<div class="dps-row ${r.isPlayer ? 'is-player' : ''}"><div class="dps-bar" style="width:${w}%;background:${r.col}"></div><span class="dps-name">${idx + 1}. ${r.name}</span><span class="dps-val">${r.dps} (${share}%)</span></div>`;
      }).join('');
      if (dpsBreakEl) {
        const pSkills = Object.entries(g.playerSkillDmg || {}).sort((a, b) => b[1] - a[1]);
        const pTot = pSkills.reduce((s, [, v]) => s + v, 0);
        dpsBreakEl.textContent = pTot > 0
          ? pSkills.slice(0, 3).map(([k, v]) => `${k} ${Math.round((v / pTot) * 100)}%`).join(' · ')
          : (playerSpec === 'melee' ? '贴身平砍 · 风暴打击 · 闪电链' : '混乱箭 · 烧尽');
      }
    }
  }

  function openPause() {
    if (!g || g.ended) return;
    g.paused = true;
    const cfg = g.cfg;
    document.getElementById('pauseBossTitle').textContent = `#${cfg.index} ${cfg.cnName} · 最优解攻略`;
    document.getElementById('pauseCompendium').innerHTML = `
      <p><b>完整阶段流程：</b>${cfg.flowSteps.join(' → ')}</p>
      <p style="margin-top:6px;"><b>机制概要：</b>${cfg.summary}</p>
      <p style="margin-top:8px;color:#ffdf33;"><b>实战最优站位与应对：</b></p>
      <ul>${cfg.tips.map((t) => `<li>${t}</li>`).join('')}</ul>
    `;
    pauseOverlayEl.classList.remove('hidden');
  }

  // --- Events ---
  window.addEventListener('pointerdown', () => BGM.unlock(), { passive: true });
  window.addEventListener('keydown', (e) => {
    const ccOv = document.getElementById('charCreateOverlay');
    if (ccOv && !ccOv.classList.contains('hidden')) {
      if (e.code === 'Enter') { e.preventDefault(); confirmCharCreate(); }
      return;
    }
    BGM.unlock();
    keys[e.code] = true;
    if (!tipOverlayEl.classList.contains('hidden')) {
      if (e.code === 'Space' || e.code === 'Enter' || e.code === 'Escape') { e.preventDefault(); tipOverlayEl.classList.add('hidden'); if (g) g.paused = false; }
      return;
    }
    if (!endOverlayEl.classList.contains('hidden')) { if (e.code === 'Enter') startBoss(currentBossIdx); return; }
    if (e.code === 'Escape') {
      if (!g) return;
      if (!pauseOverlayEl.classList.contains('hidden')) { pauseOverlayEl.classList.add('hidden'); g.paused = false; }
      else if (!g.ended) openPause();
      return;
    }
    if (e.code === 'KeyE') triggerAction('dispel');
    else if (e.code === 'KeyQ') triggerAction('contextQ');
    else if (e.code === 'KeyX' && g && !g.paused && !g.ended) {
      g.playerHoldDps = !g.playerHoldDps;
      const p0 = g.squad && g.squad[0];
      if (p0) addFloat(p0.x, p0.y - 26, g.playerHoldDps ? '✋ 已停手 (按[X]恢复输出)' : '⚔️ 已恢复输出!', g.playerHoldDps ? '#2ee59d' : '#ffdf33', 16);
      sfx(g.playerHoldDps ? 360 : 580, 0.08, 'triangle', 0.04);
    }
  });
  window.addEventListener('keyup', (e) => { keys[e.code] = false; });

  canvas.addEventListener('mousemove', (e) => {
    const r = canvas.getBoundingClientRect();
    mouse.x = ((e.clientX - r.left) / r.width) * W;
    mouse.y = ((e.clientY - r.top) / r.height) * H;
  });
  canvas.addEventListener('mousedown', (e) => {
    if (e.button === 0) {
      const r = canvas.getBoundingClientRect();
      handleCanvasClick(((e.clientX - r.left) / r.width) * W, ((e.clientY - r.top) / r.height) * H);
    }
  });

  const toggleTips = () => { showTips = !showTips; renderMenu(); };
  const toggleMute = () => { muted = !muted; BGM.syncMute(); renderMenu(); };
  const toggleGuideMap = () => { showGuideMap = !showGuideMap; renderMenu(); };
  const togglePlayerSpec = () => {
    playerSpec = playerSpec === 'melee' ? 'ranged' : 'melee';
    try { localStorage.setItem('hyjal_v6_player_spec', playerSpec); } catch {}
    syncPlayerSpecUi();
    if (g && g.squad && g.squad[0]) {
      const p0 = g.squad[0];
      addFloat(p0.x, p0.y - 22, playerSpec === 'melee' ? '⚡ 已切换：蓝色增强萨 (近身平砍+风暴打击+闪电链!)' : '🔮 已切换：紫色术士 (远程混乱箭+烧尽!)', playerSpec === 'melee' ? '#38bdf8' : '#c084fc', 16);
      sfx(playerSpec === 'melee' ? 320 : 540, 0.1, 'triangle', 0.05, playerSpec === 'melee' ? 220 : 760);
    } else {
      renderMenu();
    }
  };
  const menuSpecBtnEl = document.getElementById('menuSpecBtn');
  if (menuSpecBtnEl) menuSpecBtnEl.addEventListener('click', togglePlayerSpec);
  const menuSpecCardEl = document.getElementById('menuSpecCard');
  if (menuSpecCardEl) menuSpecCardEl.addEventListener('click', openCharCreateModal);
  const ccCardRangedEl = document.getElementById('ccCardRanged');
  const ccCardMeleeEl = document.getElementById('ccCardMelee');
  const selectCcSpec = (sp) => {
    ccSelectedSpec = sp;
    if (ccCardRangedEl) ccCardRangedEl.classList.toggle('active', sp !== 'melee');
    if (ccCardMeleeEl) ccCardMeleeEl.classList.toggle('active', sp === 'melee');
    sfx(sp === 'melee' ? 320 : 520, 0.08, 'triangle', 0.04, sp === 'melee' ? 220 : 680);
  };
  if (ccCardRangedEl) ccCardRangedEl.addEventListener('click', () => selectCcSpec('ranged'));
  if (ccCardMeleeEl) ccCardMeleeEl.addEventListener('click', () => selectCcSpec('melee'));
  const btnRandomNameEl = document.getElementById('btnRandomName');
  if (btnRandomNameEl) btnRandomNameEl.addEventListener('click', () => {
    const inp = document.getElementById('charNameInput');
    if (inp) inp.value = WOW_RANDOM_NAMES[Math.floor(Math.random() * WOW_RANDOM_NAMES.length)];
    sfx(620, 0.06, 'sine', 0.035, 840);
  });
  const btnCharConfirmEl = document.getElementById('btnCharCreateConfirm');
  if (btnCharConfirmEl) btnCharConfirmEl.addEventListener('click', confirmCharCreate);
  const btnPlayerSpecEl = document.getElementById('btnPlayerSpec');
  if (btnPlayerSpecEl) btnPlayerSpecEl.addEventListener('click', togglePlayerSpec);
  document.getElementById('menuTipsBtn').addEventListener('click', toggleTips);
  document.getElementById('btnTipsToggle').addEventListener('click', toggleTips);
  document.querySelectorAll('.raid-tab').forEach((btn) => {
    btn.addEventListener('click', () => {
      const rid = btn.getAttribute('data-raid');
      if (!rid || rid === activeRaidId || !RAIDS.some((r) => r.id === rid)) return;
      activeRaidId = rid;
      currentBossIdx = 0;
      try { localStorage.setItem('hyjal_v7_raid', activeRaidId); } catch {}
      sfx(620, 0.08, 'triangle', 0.045, 780);
      renderMenu();
    });
  });
  const randBtnEl = document.getElementById('menuRandBtn');
  if (randBtnEl) randBtnEl.addEventListener('click', () => {
    randomTargets = !randomTargets;
    try { localStorage.setItem('hyjal_v5_random', randomTargets ? '1' : '0'); } catch {}
    renderMenu();
  });
  document.getElementById('btnGuideMap').addEventListener('click', toggleGuideMap);
  document.getElementById('menuMuteBtn').addEventListener('click', toggleMute);
  document.getElementById('btnMute').addEventListener('click', toggleMute);
  const menuLootBtnEl = document.getElementById('menuLootBtn');
  if (menuLootBtnEl) menuLootBtnEl.addEventListener('click', openLootVault);
  const btnLootCloseEl = document.getElementById('btnLootVaultClose');
  if (btnLootCloseEl) btnLootCloseEl.addEventListener('click', () => {
    const ov = document.getElementById('lootVaultOverlay');
    if (ov) ov.classList.add('hidden');
  });
  const btnLootClearEl = document.getElementById('btnLootVaultClear');
  if (btnLootClearEl) btnLootClearEl.addEventListener('click', () => {
    lootBag = [];
    try { localStorage.setItem('hyjal_v6_loot_bag', '[]'); } catch {}
    updateLootBtnCount();
    openLootVault();
  });
  const btnMechInfoEl = document.getElementById('btnMechInfo');
  if (btnMechInfoEl) btnMechInfoEl.addEventListener('click', () => openMechGuideModal());
  document.getElementById('btnPause').addEventListener('click', openPause);
  document.getElementById('btnResume').addEventListener('click', () => { pauseOverlayEl.classList.add('hidden'); if (g) g.paused = false; });
  document.getElementById('btnPauseRestart').addEventListener('click', () => startBoss(currentBossIdx));
  document.getElementById('btnBackMenu').addEventListener('click', () => { g = null; BGM.setMode('menu'); pauseOverlayEl.classList.add('hidden'); battleHudEl.classList.add('hidden'); menuOverlayEl.classList.remove('hidden'); renderMenu(); });
  document.getElementById('btnTipContinue').addEventListener('click', () => { tipOverlayEl.classList.add('hidden'); if (g) g.paused = false; });
  document.getElementById('btnTipDisable').addEventListener('click', () => { showTips = false; tipOverlayEl.classList.add('hidden'); if (g) g.paused = false; renderMenu(); });
  document.getElementById('btnEndRetry').addEventListener('click', () => startBoss(currentBossIdx));
  document.getElementById('btnEndNext').addEventListener('click', () => {
    if (currentBossIdx < BOSSES.length - 1 && !isBossLocked(BOSSES[currentBossIdx + 1])) {
      currentBossIdx++;
      startBoss(currentBossIdx);
    }
  });
  document.getElementById('btnEndMenu').addEventListener('click', () => { g = null; BGM.setMode('menu'); endOverlayEl.classList.add('hidden'); battleHudEl.classList.add('hidden'); menuOverlayEl.classList.remove('hidden'); renderMenu(); });

  let hudTick = 0;
  function frame(now) {
    const dt = Math.min(0.05, (now - lastNow) / 1000);
    lastNow = now;
    update(dt);
    render();
    hudTick += dt;
    if (hudTick >= 0.06) { hudTick = 0; syncHud(); }
    requestAnimationFrame(frame);
  }

  renderMenu();
  if (!playerName) openCharCreateModal();
  requestAnimationFrame(frame);
})();

