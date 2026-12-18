/* Hyjal Summit EPIC HD-3D Warcraft Engine (Three.js r128 + PBR Textured & Animated GLB 2.0)
 * Features:
 *  - 10 bespoke WoW Hyjal Summit 3D arenas + Mount Hyjal horizon silhouette peaks + volumetric god-rays
 *  - Dramatic 4-point Warcraft rim lighting, 2048px soft shadows & grounded contact shadows
 *  - 5 sculpted 3D Warcraft hero classes + 6 3D raid adds + all 13 bosses (24 forms) with ZERO white hit-flash
 *  - Real Boss Auto-Attacks (melee lunge + sweeping 3D slash arc / ranged magic bolt) & Healer streams
 *  - Epic 3D Boss Phase Transition Pillars of Light + shockwave rings + boss roar/wing-spread + camera swell
 *  - Real 3D Boss Spell VFX: spinning cast rune circles, 3D cone breaths, lightning/meteor sky strikes,
 *    3D Singularity Black Hole vortex (#8), 3D Emerald Hurricane cyclone (#11), 3D arcane radial orbs (#3),
 *    dynamic boiling magma-water moat (#5), and 3D studio menu portraits!
 */
(function () {
  var W = 1280, H = 720, CX = 640, CY = 386, ARX = 505, ARY = 266;
  var PX = 50.5;
  var ELEV = Math.asin(ARY / ARX);
  var DIST = 60;

  var renderer = null, scene = null, camera = null;
  var sun = null, hemi = null, fill = null, rim = null, spellLight = null;
  var inited = false, active = false, loader = null;

  var arenas = {}, arenaLoading = {}, arenaOrder = [], curArenaKey = null, appliedPalKey = null;
  var arenaFlames = {}, arenaWaters = {}, arenaProps = {};
  var unitTemplates = {}, unitLoading = {};
  var bossTemplates = {}, bossLoading = {};

  var actorGroup = null, vfxGroup = null;
  var heroPool = {}, bossPool = {}, addPool = {}, addFreePool = {};
  var totemInst = null;
  var bubbleMeshes = [];
  var envParticles = null, horizonMesh = null, godRayGroup = null;
  var castRuneGroup = null, coneMesh = null;
  var singularityGroup = null, hurricaneGroup = null, moonwellGroup = null;
  var orbPool = [], beamPool = [], vfxInstPool = [], soulRibbonPool = [];

  var glowTex = null, moonTex = null, shadowTex = null, rayTex = null, runeTex = null;
  var sharedShadowGeo = null, sharedShadowMat = null, sharedBubbleGeo = null, sharedBeamGeo = null, sharedOrbGeo = null;
  var sharedRingGeoSm = null, sharedRingGeoLg = null, sharedRingMats = {};
  var tmpVecA = null, tmpVecB = null, tmpVecDir = null, tmpVecUp = null;
  var moonSprite = null;
  var portraitRenderer = null, portraitScene = null, portraitCam = null;
  var portraitQueue = [], portraitDataUrls = {};

  var PAL = {
    summit_grove: { sky: 0x071510, horizon: 0x0d261c, sun: 0xffebb8, sunInt: 1.72, hemiSky: 0x9ce2ff, hemiGround: 0x1c2e19, fill: 0x56b8ff, rim: 0xffe090, ray: 0xffdf99, moon: 0xeaf6ff, part: 'firefly', pCol: 0xfde68a },
    decay_woods:  { sky: 0x091108, horizon: 0x162210, sun: 0xcff08e, sunInt: 1.48, hemiSky: 0x89ba76, hemiGround: 0x1d2314, fill: 0x9b5cff, rim: 0xa3e635, ray: 0xbef264, moon: 0xc8f582, part: 'spore',   pCol: 0xa3e635 },
    ruin_camp:    { sky: 0x0c1512, horizon: 0x192820, sun: 0xffe0a6, sunInt: 1.65, hemiSky: 0xb4dcff, hemiGround: 0x262418, fill: 0x6ea8ff, rim: 0xffca6b, ray: 0xffd584, moon: 0xfff0cc, part: 'firefly', pCol: 0xfbbf24 },
    mist_lake:    { sky: 0x051418, horizon: 0x0c2830, sun: 0xaeeaff, sunInt: 1.38, hemiSky: 0x74cdd8, hemiGround: 0x102528, fill: 0x45e0cc, rim: 0x7ff7f0, ray: 0x99f6e4, moon: 0xcffafe, part: 'mist',    pCol: 0x99f6e4 },
    croc_island:  { sky: 0x05161d, horizon: 0x0d2b36, sun: 0xcaf0ff, sunInt: 1.52, hemiSky: 0x82d4e4, hemiGround: 0x152e34, fill: 0x4cc9ff, rim: 0x7dd3fc, ray: 0xbae6fd, moon: 0xdcf7ff, part: 'mist',    pCol: 0x7dd3fc },
    crypt:        { sky: 0x090514, horizon: 0x1a0e33, sun: 0xc89eff, sunInt: 1.42, hemiSky: 0x9a75f0, hemiGround: 0x1c1030, fill: 0x7c3aed, rim: 0xd8b4fe, ray: 0xc084fc, moon: 0xe9d5ff, part: 'soul',    pCol: 0xc084fc },
    snow_eclipse: { sky: 0x071326, horizon: 0x142b4c, sun: 0xe2f2ff, sunInt: 1.70, hemiSky: 0xb4dcff, hemiGround: 0x3b526c, fill: 0x78beff, rim: 0xbae6fd, ray: 0xd8eeff, moon: 0xf0f8ff, part: 'snow',    pCol: 0xffffff },
    snow_grove:   { sky: 0x061824, horizon: 0x103344, sun: 0xdcf8ff, sunInt: 1.72, hemiSky: 0x9ce8f5, hemiGround: 0x2a4b52, fill: 0x34d399, rim: 0x7dd3fc, ray: 0xa7f3d0, moon: 0xe6fff8, part: 'snow',    pCol: 0xe0f7ff },
    snow_cliff:   { sky: 0x08162a, horizon: 0x173152, sun: 0xffecc8, sunInt: 1.68, hemiSky: 0xbde0ff, hemiGround: 0x405770, fill: 0x82c0ff, rim: 0xfde68a, ray: 0xffe8c2, moon: 0xf0f8ff, part: 'snow',    pCol: 0xffffff },
    rootspire:    { sky: 0x041716, horizon: 0x0c322d, sun: 0xbaffea, sunInt: 1.58, hemiSky: 0x7beed4, hemiGround: 0x12322b, fill: 0x34d399, rim: 0x6ee7b7, ray: 0x99f6e4, moon: 0xbfffe8, part: 'spore',   pCol: 0x5eead4 },
    dream_canopy: { sky: 0x031415, horizon: 0x09302c, sun: 0xc4ffec, sunInt: 1.64, hemiSky: 0x84f7dc, hemiGround: 0x0e3830, fill: 0x2dd4bf, rim: 0x6ee7b7, ray: 0xa7f3d0, moon: 0xc8fff0, part: 'spore',   pCol: 0x6ee7b7 }
  };

  var BOSS_SCALE = {
    bandalar: 1.10, decay_tree: 1.12,
    battalion_0: 0.98, battalion_1: 1.10, battalion_2: 0.98,
    gloomlurker: 0.98, gharalis: 1.08, kathris: 1.08,
    sylvestris: 0.98, sylvestris_bird: 0.98,
    anara: 1.08, minderel: 1.04, minderel_bear: 0.94,
    stillwind: 1.04, stillwind_owl: 0.92,
    council_maev: 0.92, council_berin: 0.94, council_sandarian: 0.96, council_starsong: 0.95,
    nythus: 1.12,
    wild_king_raven: 1.02, wild_king_lizard: 1.06, wild_king_spider: 1.02, wild_king_wild: 1.12
  };

  function toWorldX(x2d) { return (x2d - CX) / PX; }
  function toWorldZ(y2d) { return (y2d - CY) / 26.6; }

  function radialTex(inner, mid, outer) {
    var c = document.createElement('canvas');
    c.width = c.height = 128;
    var g = c.getContext('2d');
    var grd = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    grd.addColorStop(0, inner);
    grd.addColorStop(0.42, mid);
    grd.addColorStop(1, outer);
    g.fillStyle = grd;
    g.fillRect(0, 0, 128, 128);
    var tex = new THREE.CanvasTexture(c);
    tex.needsUpdate = true;
    return tex;
  }

  function makeRayTex() {
    var c = document.createElement('canvas');
    c.width = 64; c.height = 256;
    var g = c.getContext('2d');
    var grd = g.createLinearGradient(0, 0, 64, 0);
    grd.addColorStop(0, 'rgba(255,255,255,0)');
    grd.addColorStop(0.5, 'rgba(255,255,255,0.85)');
    grd.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grd;
    g.fillRect(0, 0, 64, 256);
    var vfade = g.createLinearGradient(0, 0, 0, 256);
    vfade.addColorStop(0, 'rgba(0,0,0,1)');
    vfade.addColorStop(0.25, 'rgba(0,0,0,0)');
    vfade.addColorStop(0.82, 'rgba(0,0,0,0)');
    vfade.addColorStop(1, 'rgba(0,0,0,1)');
    g.globalCompositeOperation = 'destination-out';
    g.fillStyle = vfade;
    g.fillRect(0, 0, 64, 256);
    var tex = new THREE.CanvasTexture(c);
    tex.needsUpdate = true;
    return tex;
  }

  function makeRuneCircleTex() {
    var c = document.createElement('canvas');
    c.width = c.height = 256;
    var g = c.getContext('2d');
    g.translate(128, 128);
    g.strokeStyle = '#ffffff';
    g.lineWidth = 6;
    g.beginPath(); g.arc(0, 0, 114, 0, Math.PI * 2); g.stroke();
    g.lineWidth = 3;
    g.beginPath(); g.arc(0, 0, 92, 0, Math.PI * 2); g.stroke();
    g.beginPath(); g.arc(0, 0, 62, 0, Math.PI * 2); g.stroke();
    // Runic ticks + 6-point Warcraft arcane star
    for (var i = 0; i < 12; i++) {
      var a = (i / 12) * Math.PI * 2;
      g.beginPath();
      g.moveTo(Math.cos(a) * 92, Math.sin(a) * 92);
      g.lineTo(Math.cos(a) * 114, Math.sin(a) * 114);
      g.stroke();
    }
    g.lineWidth = 4;
    for (var t = 0; t < 2; t++) {
      g.beginPath();
      for (var k = 0; k <= 3; k++) {
        var ang = (k / 3) * Math.PI * 2 + t * Math.PI / 3;
        var px = Math.cos(ang) * 88, py = Math.sin(ang) * 88;
        if (k === 0) g.moveTo(px, py); else g.lineTo(px, py);
      }
      g.stroke();
    }
    var tex = new THREE.CanvasTexture(c);
    tex.needsUpdate = true;
    return tex;
  }

  function variantFor(cfg) {
    var th = (cfg && cfg.arenaTheme) || '';
    if (th === 'forest_stone') return 'summit_grove';
    if (th === 'decay_woods') return 'decay_woods';
    if (th === 'ruin_camp') return 'ruin_camp';
    if (th === 'mist_lake') return 'mist_lake';
    if (th === 'croc_island') return 'croc_island';
    if (th === 'crypt') return 'crypt';
    if (th === 'snow_eclipse') return 'snow_eclipse';
    if (th === 'snow_grove') return 'snow_grove';
    if (th === 'snow_cliff') return 'snow_cliff';
    if (th === 'rootspire_pillars') return 'rootspire';
    if (th === 'rootspire_nythus' || th === 'dream_canopy') return 'dream_canopy';
    return 'summit_grove';
  }

  function resolveBossModelKey(spriteType, sub) {
    if (spriteType === 'battalion') {
      var bi = (sub === 0 || sub === 1 || sub === 2) ? sub : 0;
      return 'battalion_' + bi;
    }
    if (spriteType === 'sylvestris' && sub === 'bird') return 'sylvestris_bird';
    if (spriteType === 'minderel' && sub === 'bear') return 'minderel_bear';
    if (spriteType === 'stillwind' && sub === 'owl') return 'stillwind_owl';
    if (spriteType === 'gharalis' && sub === 'ghost') return 'kathris';
    if (spriteType === 'council') return 'council_' + (sub || 'sandarian');
    if (spriteType === 'wild_king') return 'wild_king_' + (sub || 'wild');
    return spriteType || 'bandalar';
  }

  function resolveAddModelKey(ad) {
    var t = ad.type || '';
    if (t === 'moon_rider') return 'boss_bandalar';
    if (t === 'claw_druid') return 'boss_feral_bear';
    if (t === 'silken_tomb' || t === 'bramble' || t === 'water_bubble') return 'add_cocoon';
    if (t === 'totem') return 'add_totem';
    if (t === 'wild_spirit' || t === 'soul_mirror' || t === 'sorrow_tear' || t === 'sonya_avatar' || t === 'charmed_ally') return 'add_spirit';
    if (t === 'mist_horror' || t === 'earth_elem' || t === 'fel_infernal' || t === 'onyxia_guard') return 'add_horror';
    if (t === 'raptor' || t === 'fel_imp' || t === 'onyxia_whelp') return 'add_beast';
    return 'add_treant';
  }

  function boostMaterial(m) {
    if (!m) return;
    m.side = THREE.DoubleSide;
    // Give Warcraft armor/metals rich specular sheen & crisp readability
    if (m.metalness > 0.3) m.roughness = Math.min(m.roughness, 0.36);
    if (m.emissive && (m.emissive.r + m.emissive.g + m.emissive.b) > 0.05) {
      var isBright = /flame|eye|glow|rune|bolt|star|orb|crystal|fel|fire|frost|void|lunar|core|blade|weapon|wing|wind|wisp/i.test(m.name || '');
      m.emissiveIntensity = isBright ? 1.75 : 0.92;
    }
  }

  function makeContactShadow(r) {
    var m = new THREE.Mesh(sharedShadowGeo, sharedShadowMat);
    m.scale.set(r * 2.2, r * 2.2, 1);
    m.rotation.x = -Math.PI / 2;
    m.position.y = 0.03;
    return m;
  }

  function prepTemplate(root, castSh) {
    root.traverse(function (o) {
      if (o.isMesh) {
        o.castShadow = !!castSh;
        o.receiveShadow = true;
        if (o.material) boostMaterial(o.material);
      }
    });
    return root;
  }

  function cloneModel(template, cloneMats, castSh) {
    var root = template.clone(true);
    var parts = {}, mats = [];
    root.traverse(function (o) {
      if (o.name && o.name.indexOf('Anim_') === 0) parts[o.name] = o;
      if (o.isMesh) {
        o.castShadow = castSh !== undefined ? !!castSh : true;
        o.receiveShadow = true;
        if (o.material) {
          if (cloneMats) {
            o.material = o.material.clone();
            boostMaterial(o.material);
          }
          mats.push(o.material);
        }
      }
    });
    return { root: root, parts: parts, mats: mats };
  }

  function disposeTree(obj) {
    if (!obj) return;
    obj.traverse(function (o) {
      if (o.geometry) o.geometry.dispose();
      if (o.material) {
        var ms = Array.isArray(o.material) ? o.material : [o.material];
        for (var i = 0; i < ms.length; i++) {
          if (ms[i].map && ms[i].map !== glowTex && ms[i].map !== shadowTex && ms[i].map !== moonTex && ms[i].map !== rayTex && ms[i].map !== runeTex) {
            ms[i].map.dispose();
          }
          ms[i].dispose();
        }
      }
    });
  }

  function evictOldArenas(keepKey) {
    // Keep at most 2 arenas in GPU VRAM (current + 1 recent) to avoid multi-arena VRAM bloat!
    arenaOrder = arenaOrder.filter(function (k) { return k !== keepKey; });
    arenaOrder.push(keepKey);
    while (arenaOrder.length > 2) {
      var oldKey = arenaOrder.shift();
      if (oldKey !== keepKey && arenas[oldKey]) {
        scene.remove(arenas[oldKey]);
        disposeTree(arenas[oldKey]);
        delete arenas[oldKey];
        delete arenaFlames[oldKey];
        delete arenaWaters[oldKey];
        delete arenaProps[oldKey];
      }
    }
  }

  function loadArena(key) {
    if (arenas[key] || arenaLoading[key] || !loader) return;
    arenaLoading[key] = true;
    loader.load('assets3d/' + key + '.glb', function (gltf) {
      var root = gltf.scene;
      root.visible = (curArenaKey === key);
      var flames = [], waters = [], props = { bridge: null, northPillar: null };
      var flameNodes = [];
      root.traverse(function (o) {
        if (o.name === 'BridgeLoS') props.bridge = o;
        if (o.name === 'NorthPillarLoS') props.northPillar = o;
        if (o.name && o.name.indexOf('Flame_') === 0) flameNodes.push(o);
        if (o.isMesh) {
          var nm = (o.name || '') + ' ' + ((o.material && o.material.name) || '');
          var isFloor = /ArenaPlatform|CentralIsland|Water|Terrain/i.test(nm);
          o.castShadow = !isFloor;
          o.receiveShadow = true;
          if (o.material) {
            boostMaterial(o.material);
            if (/flame/i.test(nm)) {
              o.material.emissiveIntensity = 2.0;
              o.material.toneMapped = false;
              flames.push(o.material);
            }
            if (/water/i.test(nm)) {
              waters.push({ mesh: o, mat: o.material, isMoat: /WaterMoat/i.test(nm) });
            }
          }
        }
      });
      scene.add(root);
      root.updateMatrixWorld(true);
      var glowSprites = [];
      flameNodes.forEach(function (fn, idx) {
        var p = new THREE.Vector3();
        fn.getWorldPosition(p);
        var sp = new THREE.Sprite(new THREE.SpriteMaterial({
          map: glowTex,
          color: key === 'crypt' ? 0xc084fc : (key === 'dream_canopy' || key === 'rootspire') ? 0x6ee7b7 : (key === 'snow_eclipse' || key === 'mist_lake') ? 0x7dd3fc : 0xffbe66,
          transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false
        }));
        sp.position.copy(root.worldToLocal(p.clone()));
        sp.scale.set(2.6, 2.6, 1);
        root.add(sp);
        glowSprites.push({ sprite: sp, base: 2.6, phase: idx * 1.43 });
      });
      arenas[key] = root;
      arenaFlames[key] = { mats: flames, sprites: glowSprites };
      arenaWaters[key] = waters;
      arenaProps[key] = props;
      arenaLoading[key] = false;
      evictOldArenas(curArenaKey || key);
    }, undefined, function (err) {
      arenaLoading[key] = false;
      console.warn('HYJAL3D: failed to load arena', key, err);
    });
  }

  function loadUnit(key) {
    if (unitTemplates[key] || unitLoading[key] || !loader) return;
    unitLoading[key] = true;
    loader.load('assets3d/units/' + key + '.glb', function (gltf) {
      var isHero = key.indexOf('hero_') === 0;
      unitTemplates[key] = prepTemplate(gltf.scene, isHero);
      unitLoading[key] = false;
      if (key === 'hero_player') flushPortraitQueue();
    }, undefined, function () { unitLoading[key] = false; });
  }

  function loadBossModel(key) {
    if (bossTemplates[key] || bossLoading[key] || !loader) return;
    bossLoading[key] = true;
    loader.load('assets3d/bosses/' + key + '.glb', function (gltf) {
      bossTemplates[key] = prepTemplate(gltf.scene, true);
      bossLoading[key] = false;
      flushPortraitQueue();
    }, undefined, function () { bossLoading[key] = false; });
  }

  function preloadForBoss(cfg) {
    if (!inited) init();
    if (!loader || !cfg) return;
    loadArena(variantFor(cfg));
    var id = cfg.id;
    if (id === 'battalion') {
      loadBossModel('battalion_0'); loadBossModel('battalion_1'); loadBossModel('battalion_2');
    } else if (id === 'council') {
      loadBossModel('council_maev'); loadBossModel('council_berin');
      loadBossModel('council_sandarian'); loadBossModel('council_starsong');
    } else if (id === 'wild_king') {
      loadBossModel('wild_king_raven'); loadBossModel('wild_king_lizard');
      loadBossModel('wild_king_spider'); loadBossModel('wild_king_wild');
    } else if (id === 'sylvestris') {
      loadBossModel('sylvestris'); loadBossModel('sylvestris_bird');
    } else if (id === 'minderel') {
      loadBossModel('minderel'); loadBossModel('minderel_bear'); loadBossModel('bandalar');
    } else if (id === 'stillwind') {
      loadBossModel('stillwind'); loadBossModel('stillwind_owl');
    } else if (id === 'gharalis') {
      loadBossModel('gharalis'); loadBossModel('kathris');
    } else {
      loadBossModel(resolveBossModelKey(cfg.spriteType, cfg.defaultSubSprite !== undefined ? cfg.defaultSubSprite : null));
      if (cfg.partnerModelKey) loadBossModel(cfg.partnerModelKey);
    }
  }

  // --- Epic Mount Hyjal Horizon Peaks + Volumetric Diagonal God-Rays ---

  function initEpicBackdrop() {
    // 1. Distant jagged Mount Hyjal Alpine Peak Silhouette Ring (around northern horizon)
    var segs = 48;
    var geo = new THREE.CylinderGeometry(29.5, 31.5, 11.5, segs, 2, true, Math.PI * 0.65, Math.PI * 1.70);
    var pos = geo.attributes.position;
    for (var i = 0; i < pos.count; i++) {
      var y = pos.getY(i);
      if (y > 2.0) {
        var x = pos.getX(i), z = pos.getZ(i);
        var a = Math.atan2(z, x);
        var ridge = Math.sin(a * 9) * 2.6 + Math.cos(a * 17) * 1.5 + Math.abs(Math.sin(a * 5)) * 2.2;
        pos.setY(i, y + ridge);
      }
    }
    geo.computeVertexNormals();
    horizonMesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({
      color: 0x0d261c, side: THREE.BackSide, fog: true
    }));
    horizonMesh.position.y = 2.6;
    scene.add(horizonMesh);

    // 2. Dramatic Diagonal Warcraft Volumetric Light Shafts (God-Rays!)
    godRayGroup = new THREE.Group();
    var rayConfigs = [
      { x: -6.8, z: -6.5, w: 3.4, h: 19, op: 0.085 },
      { x: -1.5, z: -8.2, w: 4.2, h: 21, op: 0.075 },
      { x: 4.5,  z: -6.0, w: 3.0, h: 18, op: 0.065 },
      { x: -4.2, z: -1.5, w: 2.6, h: 16, op: 0.050 }
    ];
    for (var ri = 0; ri < rayConfigs.length; ri++) {
      var rc = rayConfigs[ri];
      var rm = new THREE.Mesh(
        new THREE.PlaneGeometry(rc.w, rc.h),
        new THREE.MeshBasicMaterial({
          map: rayTex, color: 0xffdf99, transparent: true, opacity: rc.op,
          blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide
        })
      );
      rm.position.set(rc.x, 6.2, rc.z);
      rm.rotation.set(-0.22, 0.15, -0.34);
      rm.userData.baseOp = rc.op;
      rm.userData.phase = ri * 1.7;
      godRayGroup.add(rm);
    }
    scene.add(godRayGroup);
  }

  function initSpellVfxSystems() {
    vfxGroup = new THREE.Group();
    scene.add(vfxGroup);

    // 1. Double counter-rotating Warcraft Boss Cast Rune Circle
    castRuneGroup = new THREE.Group();
    var rOuter = new THREE.Mesh(
      new THREE.PlaneGeometry(4.4, 4.4),
      new THREE.MeshBasicMaterial({ map: runeTex, color: 0x38bdf8, transparent: true, opacity: 0.78, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    rOuter.rotation.x = -Math.PI / 2;
    rOuter.position.y = 0.09;
    var rInner = new THREE.Mesh(
      new THREE.PlaneGeometry(2.8, 2.8),
      new THREE.MeshBasicMaterial({ map: runeTex, color: 0xffffff, transparent: true, opacity: 0.52, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    rInner.rotation.x = -Math.PI / 2;
    rInner.position.y = 0.11;
    castRuneGroup.add(rOuter, rInner);
    castRuneGroup.userData = { outer: rOuter, inner: rInner };
    castRuneGroup.visible = false;
    vfxGroup.add(castRuneGroup);

    // 2. 3D Volumetric Frontal Breath / Cleave Cone Mesh
    coneMesh = new THREE.Mesh(
      new THREE.CircleGeometry(1, 24, -0.5, 1.0),
      new THREE.MeshBasicMaterial({ color: 0xff3b5c, transparent: true, opacity: 0.34, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })
    );
    coneMesh.rotation.x = -Math.PI / 2;
    coneMesh.position.y = 0.12;
    coneMesh.visible = false;
    vfxGroup.add(coneMesh);

    // 3. #8 Anara 3D Singularity Black Hole + Spinning Accretion Vortex (compact inside Moonwell!)
    singularityGroup = new THREE.Group();
    var bhCore = new THREE.Mesh(
      new THREE.SphereGeometry(0.62, 20, 14),
      new THREE.MeshBasicMaterial({ color: 0x05020a })
    );
    bhCore.position.y = 0.85;
    var bhHalo = new THREE.Mesh(
      new THREE.TorusGeometry(0.96, 0.11, 12, 36),
      new THREE.MeshBasicMaterial({ color: 0xc084fc, transparent: true, opacity: 0.88, blending: THREE.AdditiveBlending })
    );
    bhHalo.rotation.x = Math.PI / 2.2;
    bhHalo.position.y = 0.85;
    var bhDisc = new THREE.Mesh(
      new THREE.PlaneGeometry(3.4, 3.4),
      new THREE.MeshBasicMaterial({ map: runeTex, color: 0x9333ea, transparent: true, opacity: 0.52, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    bhDisc.rotation.x = -Math.PI / 2;
    bhDisc.position.y = 0.12;
    singularityGroup.add(bhCore, bhHalo, bhDisc);
    singularityGroup.userData = { halo: bhHalo, disc: bhDisc };
    singularityGroup.visible = false;
    vfxGroup.add(singularityGroup);

    // 4. #11 Council 3D Spinning Emerald Hurricane Funnel!
    hurricaneGroup = new THREE.Group();
    for (var hi = 0; hi < 5; hi++) {
      var hr = 0.75 + hi * 0.42;
      var ht = new THREE.Mesh(
        new THREE.TorusGeometry(hr, 0.09 + hi * 0.02, 8, 28),
        new THREE.MeshBasicMaterial({ color: hi % 2 === 0 ? 0x4ade80 : 0xa7f3d0, transparent: true, opacity: 0.65 - hi * 0.08, blending: THREE.AdditiveBlending, depthWrite: false })
      );
      ht.rotation.x = Math.PI / 2;
      ht.position.y = 0.35 + hi * 0.72;
      hurricaneGroup.add(ht);
    }
    var hCone = new THREE.Mesh(
      new THREE.CylinderGeometry(2.3, 0.55, 4.0, 18, 1, true),
      new THREE.MeshBasicMaterial({ color: 0x22c55e, transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })
    );
    hCone.position.y = 2.0;
    hurricaneGroup.add(hCone);
    hurricaneGroup.visible = false;
    vfxGroup.add(hurricaneGroup);

    // 5. #8 Anara 3D Central Moonwell Light-to-Dark Time-Phase Energy Well!
    moonwellGroup = new THREE.Group();
    var mwDisc = new THREE.Mesh(
      new THREE.CircleGeometry(2.65, 32),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.45, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    mwDisc.rotation.x = -Math.PI / 2;
    mwDisc.position.y = 0.09;
    var mwRing = new THREE.Mesh(
      new THREE.PlaneGeometry(6.2, 6.2),
      new THREE.MeshBasicMaterial({ map: runeTex, color: 0xe0f2fe, transparent: true, opacity: 0.65, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    mwRing.rotation.x = -Math.PI / 2;
    mwRing.position.y = 0.11;
    var mwBeam = new THREE.Mesh(
      new THREE.CylinderGeometry(1.15, 2.25, 11.5, 20, 1, true),
      new THREE.MeshBasicMaterial({ color: 0xbae6fd, transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })
    );
    mwBeam.position.y = 5.75;
    moonwellGroup.add(mwDisc, mwRing, mwBeam);
    moonwellGroup.userData = { disc: mwDisc, ring: mwRing, beam: mwBeam };
    moonwellGroup.visible = false;
    vfxGroup.add(moonwellGroup);
  }

  function initEnvParticles() {
    var count = 64;
    var geo = new THREE.BufferGeometry();
    var pos = new Float32Array(count * 3);
    var seed = new Float32Array(count);
    for (var i = 0; i < count; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 30;
      pos[i * 3 + 1] = Math.random() * 8.5;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 26;
      seed[i] = Math.random() * 6.28;
    }
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    var mat = new THREE.PointsMaterial({
      map: glowTex, color: 0xfde68a, size: 0.45,
      transparent: true, opacity: 0.76, blending: THREE.AdditiveBlending, depthWrite: false
    });
    envParticles = new THREE.Points(geo, mat);
    envParticles.userData.seeds = seed;
    scene.add(envParticles);
  }

  function updateEnvParticles(pal, t) {
    if (!envParticles) return;
    var mode = pal.part || 'firefly';
    envParticles.material.color.setHex(pal.pCol || 0xfde68a);
    envParticles.material.size = mode === 'snow' ? 0.38 : mode === 'mist' ? 1.35 : 0.48;
    envParticles.material.opacity = mode === 'mist' ? 0.22 : 0.78;
    var arr = envParticles.geometry.attributes.position.array;
    var seeds = envParticles.userData.seeds;
    for (var i = 0; i < seeds.length; i++) {
      var s = seeds[i];
      if (mode === 'snow') {
        arr[i * 3 + 1] -= 0.055 + (i % 4) * 0.015;
        arr[i * 3] += Math.sin(t * 1.4 + s) * 0.025;
        if (arr[i * 3 + 1] < 0) arr[i * 3 + 1] = 8.5;
      } else if (mode === 'soul' || mode === 'spore') {
        arr[i * 3 + 1] += 0.024 + (i % 3) * 0.009;
        arr[i * 3] += Math.sin(t * 0.9 + s) * 0.02;
        if (arr[i * 3 + 1] > 8.0) arr[i * 3 + 1] = 0.2;
      } else if (mode === 'mist') {
        arr[i * 3] += Math.cos(t * 0.35 + s) * 0.022;
        arr[i * 3 + 1] = 0.55 + Math.sin(t * 0.6 + s) * 0.32;
      } else {
        arr[i * 3] += Math.sin(t * 0.7 + s) * 0.018;
        arr[i * 3 + 1] = 1.2 + Math.sin(t * 1.1 + s * 2) * 0.95 + (i % 4) * 0.55;
      }
    }
    envParticles.geometry.attributes.position.needsUpdate = true;
  }

  function init() {
    if (inited) return;
    var canvas = document.getElementById('scene3d');
    if (!canvas || typeof THREE === 'undefined') return;
    try {
      renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
      renderer.setPixelRatio(1);
      renderer.setSize(W, H, false);
      renderer.outputEncoding = THREE.sRGBEncoding;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.18;
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      renderer.domElement.style.display = 'none';
    } catch (e) {
      console.warn('HYJAL3D WebGL init failed', e);
      renderer = null;
      return;
    }
    inited = true;

    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x071510);
    scene.fog = new THREE.FogExp2(0x071510, 0.0082);

    glowTex = radialTex('rgba(255,248,215,0.98)', 'rgba(255,195,95,0.52)', 'rgba(255,140,40,0)');
    moonTex = radialTex('rgba(255,255,255,0.98)', 'rgba(200,232,255,0.58)', 'rgba(150,200,255,0)');
    shadowTex = radialTex('rgba(4,6,12,0.88)', 'rgba(4,6,12,0.45)', 'rgba(4,6,12,0)');
    rayTex = makeRayTex();
    runeTex = makeRuneCircleTex();

    // Shared reusable geometries/materials & scratch vectors (zero per-frame allocations!)
    sharedShadowGeo = new THREE.PlaneGeometry(1, 1);
    sharedShadowMat = new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, opacity: 0.62, depthWrite: false });
    sharedRingGeoSm = new THREE.RingGeometry(0.34, 0.42, 24);
    sharedRingGeoLg = new THREE.RingGeometry(0.44, 0.54, 24);
    sharedBubbleGeo = new THREE.SphereGeometry(0.14, 8, 6);
    sharedBeamGeo = new THREE.CylinderGeometry(0.08, 0.08, 1.0, 6);
    sharedOrbGeo = new THREE.SphereGeometry(0.32, 10, 8);
    tmpVecA = new THREE.Vector3();
    tmpVecB = new THREE.Vector3();
    tmpVecDir = new THREE.Vector3();
    tmpVecUp = new THREE.Vector3(0, 1, 0);

    var left = -CX / PX, right = (W - CX) / PX;
    var top = CY / PX, bottom = -(H - CY) / PX;
    camera = new THREE.OrthographicCamera(left, right, top, bottom, 0.1, 200);
    camera.position.set(0, Math.sin(ELEV) * DIST, Math.cos(ELEV) * DIST);
    camera.lookAt(0, 0, 0);

    // 4-Point Dramatic Warcraft Lighting Rig (1024px shadows = 4x faster GPU shadow pass!)
    hemi = new THREE.HemisphereLight(0x9ce2ff, 0x1c2e19, 0.68);
    scene.add(hemi);

    sun = new THREE.DirectionalLight(0xffebb8, 1.72);
    sun.position.set(-11, 25, 15);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.camera.left = -16; sun.shadow.camera.right = 16;
    sun.shadow.camera.top = 16; sun.shadow.camera.bottom = -16;
    sun.shadow.camera.near = 2; sun.shadow.camera.far = 95;
    sun.shadow.bias = -0.0007;
    scene.add(sun);
    scene.add(sun.target);

    fill = new THREE.DirectionalLight(0x56b8ff, 0.56);
    fill.position.set(14, 9, 10);
    scene.add(fill);

    // Back-top heroic rim light for dramatic WoW silhouettes & metallic pauldrons!
    rim = new THREE.DirectionalLight(0xffe090, 0.85);
    rim.position.set(4, 14, -18);
    scene.add(rim);

    spellLight = new THREE.PointLight(0xffdf33, 0.0, 16);
    spellLight.position.set(0, 3.2, 0);
    scene.add(spellLight);

    moonSprite = new THREE.Sprite(new THREE.SpriteMaterial({
      map: moonTex, color: 0xeaf6ff, transparent: true, opacity: 0.9, depthWrite: false
    }));
    moonSprite.position.set(8.2, -18.0, -40);
    moonSprite.scale.set(6.2, 6.2, 6.2);
    moonSprite.renderOrder = -5;
    scene.add(moonSprite);

    initEpicBackdrop();
    actorGroup = new THREE.Group();
    scene.add(actorGroup);
    initSpellVfxSystems();
    initEnvParticles();

    if (typeof THREE.GLTFLoader !== 'function') return;
    loader = new THREE.GLTFLoader();

    ['hero_player', 'hero_shaman', 'hero_warlock', 'hero_tank', 'hero_healer', 'hero_melee', 'hero_ranged',
     'add_treant', 'add_horror', 'add_spirit', 'add_cocoon', 'add_beast', 'add_totem'].forEach(loadUnit);
    loadArena('summit_grove');
  }

  // --- Heroes, Bosses (ZERO White Hit-Flash!), Adds & Real 3D VFX ---

  function heroRoleKey(u) {
    if (u.isPlayer) return u.spec === 'melee' ? 'hero_shaman' : 'hero_warlock';
    if (u.rangedTank) return 'hero_ranged';
    if (u.role === 'tank') return 'hero_tank';
    if (u.role === 'healer') return 'hero_healer';
    return u.subRole === 'melee' ? 'hero_melee' : 'hero_ranged';
  }

  // Real 3D Inverted-Hull Contour Outline Mesh for the Playable Character (moves with every Anim_* bone!)
  function attachPlayerContourOutline(root, outlineColHex) {
    var outMat = new THREE.MeshBasicMaterial({
      color: outlineColHex,
      side: THREE.BackSide,
      transparent: true,
      opacity: 0.92,
      depthWrite: false
    });
    var meshes = [];
    root.traverse(function (o) {
      if (o.isMesh && o.geometry && !o.userData.isOutline) meshes.push(o);
    });
    for (var i = 0; i < meshes.length; i++) {
      var m = meshes[i];
      var gClone = m.geometry.clone();
      if (!gClone.attributes.normal) gClone.computeVertexNormals();
      var pos = gClone.attributes.position;
      var norm = gClone.attributes.normal;
      if (pos && norm) {
        var thick = 0.048;
        for (var vi = 0; vi < pos.count; vi++) {
          pos.setXYZ(
            vi,
            pos.getX(vi) + norm.getX(vi) * thick,
            pos.getY(vi) + norm.getY(vi) * thick,
            pos.getZ(vi) + norm.getZ(vi) * thick
          );
        }
        pos.needsUpdate = true;
      }
      var om = new THREE.Mesh(gClone, outMat);
      om.scale.setScalar(1.02);
      om.userData.isOutline = true;
      om.castShadow = false;
      om.receiveShadow = false;
      m.add(om);
    }
    return outMat;
  }

  function makeRoleRing(colHex, isBig) {
    var mk = colHex + '_' + (isBig ? '1' : '0');
    if (!sharedRingMats[mk]) {
      sharedRingMats[mk] = new THREE.MeshBasicMaterial({ color: colHex, transparent: true, opacity: isBig ? 0.94 : 0.72, side: THREE.DoubleSide });
    }
    var m = new THREE.Mesh(isBig ? sharedRingGeoLg : sharedRingGeoSm, sharedRingMats[mk]);
    m.rotation.x = -Math.PI / 2;
    m.position.y = 0.05;
    return m;
  }

  function syncHeroes(g, t) {
    var activeIds = {};
    var squad = g.squad || [];
    var squadScale = squad.length >= 30 ? 0.46 : squad.length >= 16 ? 0.55 : 0.63;
    for (var i = 0; i < squad.length; i++) {
      var u = squad[i];
      var rk = heroRoleKey(u);
      var id = u.id || ('u_' + i);
      activeIds[id] = true;
      var inst = heroPool[id];
      var desiredScale = u.isPlayer ? 0.78 : squadScale;
      if (!inst || inst.roleKey !== rk || Math.abs((inst.scale || 0) - desiredScale) > 0.02) {
        if (inst) actorGroup.remove(inst.group);
        if (!unitTemplates[rk]) continue;
        var grp = new THREE.Group();
        var cl = cloneModel(unitTemplates[rk], u.isPlayer, true);
        cl.root.scale.set(desiredScale, desiredScale, desiredScale);
        var outlineMat = null;
        if (u.isPlayer) {
          var outHex = u.spec === 'melee' ? 0x5ce1ff : 0xe09dff;
          outlineMat = attachPlayerContourOutline(cl.root, outHex);
          // Subtle self-rim boost so player armor pops crisply even inside heavy melee clumps
          for (var pm = 0; pm < cl.mats.length; pm++) {
            var matP = cl.mats[pm];
            if (matP && matP.emissive && (matP.emissive.r + matP.emissive.g + matP.emissive.b) < 0.05) {
              matP.emissive.setHex(u.spec === 'melee' ? 0x0b4f8c : 0x4c1d95);
              matP.emissiveIntensity = 0.28;
            }
          }
        }
        grp.add(cl.root);
        grp.add(makeContactShadow(u.isPlayer ? 0.62 : 0.48));
        var ringCol = u.isPlayer ? (u.spec === 'melee' ? 0x38bdf8 : 0xc084fc) : u.rangedTank ? 0x38bdf8 : u.role === 'tank' ? 0x38bdf8 : u.role === 'healer' ? 0x2ee59d : u.subRole === 'melee' ? 0xfb7185 : 0xfb923c;
        grp.add(makeRoleRing(ringCol, u.isPlayer || !!u.rangedTank));
        if (u.isPlayer) {
          var outerHalo = new THREE.Mesh(
            new THREE.RingGeometry(0.56, 0.64, 28),
            new THREE.MeshBasicMaterial({ color: 0xffdf33, transparent: true, opacity: 0.85, side: THREE.DoubleSide })
          );
          outerHalo.rotation.x = -Math.PI / 2;
          outerHalo.position.y = 0.06;
          grp.add(outerHalo);
        }
        actorGroup.add(grp);
        inst = heroPool[id] = { group: grp, model: cl.root, roleKey: rk, scale: desiredScale, parts: cl.parts, outlineMat: outlineMat, lx: toWorldX(u.x), lz: toWorldZ(u.y), facing: 0 };
      }
      var wx = toWorldX(u.x), wz = toWorldZ(u.y);
      var dx = wx - inst.lx, dz = wz - inst.lz;
      var spd = Math.hypot(dx, dz);
      var mSwing = u.meleeSwing || 0;
      var ssSwing = u.stormstrikeSwing || 0;
      var cSwing = u.castSwing || 0;
      if ((mSwing > 0 || ssSwing > 0 || cSwing > 0) && u.attackFaceAng !== undefined) {
        var atkAng = Math.PI / 2 - u.attackFaceAng;
        var adiff = ((atkAng - inst.facing + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
        inst.facing += adiff * 0.48;
      } else if (spd > 0.008) {
        var tgtAng = Math.atan2(dx, dz);
        var diff = ((tgtAng - inst.facing + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
        inst.facing += diff * 0.25;
      } else if (g.boss) {
        var bx = toWorldX(g.boss.x) - wx, bz = toWorldZ(g.boss.y) - wz;
        if (Math.hypot(bx, bz) > 0.1) {
          var bang = Math.atan2(bx, bz);
          var bdiff = ((bang - inst.facing + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
          inst.facing += bdiff * 0.14;
        }
      }
      inst.lx = wx; inst.lz = wz;
      var mLunge = ssSwing > 0
        ? Math.sin((ssSwing / 0.36) * Math.PI) * 0.38
        : mSwing > 0 ? Math.sin((mSwing / 0.28) * Math.PI) * 0.22 : 0;
      inst.group.visible = true;
      inst.group.position.set(wx + Math.sin(inst.facing) * mLunge, 0.02, wz + Math.cos(inst.facing) * mLunge);
      var heroRoomMul = (g.cfg && (g.cfg.id === 'kathris' || g.cfg.id === 'minderel')) ? 0.84 : 1.0;
      inst.group.scale.setScalar(heroRoomMul);
      inst.model.rotation.y = inst.facing;
      inst.model.visible = !(u.isPlayer && g.invuln > 0 && Math.floor(t * 16) % 2 === 0);
      if (inst.outlineMat) {
        inst.outlineMat.opacity = 0.78 + Math.sin(t * 7.5) * 0.16;
      }

      var walkAmp = Math.min(1.0, spd * 14.0);
      var phase = t * 11.0 + (u.seed || i * 1.3);
      var pt = inst.parts;
      if (pt.Anim_LegL) pt.Anim_LegL.rotation.x = Math.sin(phase) * 0.65 * walkAmp;
      if (pt.Anim_LegR) pt.Anim_LegR.rotation.x = -Math.sin(phase) * 0.65 * walkAmp;
      if (pt.Anim_Body) {
        var ssJump = ssSwing > 0 ? Math.sin((ssSwing / 0.36) * Math.PI) * 0.20 : 0;
        pt.Anim_Body.position.y = 0.42 + Math.abs(Math.sin(phase)) * 0.05 * walkAmp + Math.sin(t * 3.5 + i) * 0.02 + ssJump;
        pt.Anim_Body.rotation.y = ssSwing > 0
          ? Math.sin((ssSwing / 0.36) * Math.PI * 2) * 0.48
          : mSwing > 0 ? Math.sin((mSwing / 0.28) * Math.PI) * (u.meleeHand ? 0.36 : -0.36) : 0;
      }
      if (pt.Anim_Cape) pt.Anim_Cape.rotation.x = 0.15 + walkAmp * 0.35 + Math.sin(t * 6.5 + i) * 0.12 + (ssSwing > 0 ? 0.45 : 0);
      if (ssSwing > 0) {
        // Enhancement Shaman Stormstrike: BOTH lightning axes swing forward in a fierce X-cross!
        var ssAmt = Math.sin((ssSwing / 0.36) * Math.PI) * 1.75;
        if (pt.Anim_ArmR) pt.Anim_ArmR.rotation.x = -ssAmt;
        if (pt.Anim_ArmL) pt.Anim_ArmL.rotation.x = -ssAmt;
      } else if (mSwing > 0) {
        var swAmt = Math.sin((mSwing / 0.28) * Math.PI) * 1.45;
        if (pt.Anim_ArmR) pt.Anim_ArmR.rotation.x = u.meleeHand ? -swAmt : -0.25 + swAmt * 0.35;
        if (pt.Anim_ArmL) pt.Anim_ArmL.rotation.x = u.meleeHand ? -0.25 + swAmt * 0.35 : -swAmt;
      } else if (cSwing > 0) {
        // Warlock Incinerate / Chaos Bolt cast animation: raise staff & thrust left fel-orb forward!
        var cAmt = Math.sin((cSwing / 0.34) * Math.PI);
        if (pt.Anim_ArmR) pt.Anim_ArmR.rotation.x = -0.35 - cAmt * 1.15;
        if (pt.Anim_ArmL) pt.Anim_ArmL.rotation.x = -0.25 - cAmt * 1.35;
      } else {
        if (pt.Anim_ArmR) pt.Anim_ArmR.rotation.x = -0.18 + Math.sin(t * 5.2 + i) * 0.28 - walkAmp * Math.sin(phase) * 0.35;
        if (pt.Anim_ArmL) pt.Anim_ArmL.rotation.x = walkAmp * Math.sin(phase) * 0.35;
      }
    }
    for (var hid in heroPool) {
      if (!activeIds[hid]) heroPool[hid].group.visible = false;
    }
  }

  function makeAuraSphere(colHex, radius, opacity) {
    return new THREE.Mesh(
      new THREE.SphereGeometry(radius, 20, 14),
      new THREE.MeshBasicMaterial({ color: colHex, transparent: true, opacity: opacity, depthWrite: false })
    );
  }

  function updateOneBossSlot(slotKey, modelKey, x2d, y2d, scaleMul, facing2d, opts, t) {
    var inst = bossPool[slotKey];
    if (!inst || inst.modelKey !== modelKey) {
      if (inst) actorGroup.remove(inst.group);
      if (!bossTemplates[modelKey]) {
        loadBossModel(modelKey);
        return false;
      }
      var grp = new THREE.Group();
      var cl = cloneModel(bossTemplates[modelKey], true, true);
      grp.add(cl.root);
      var shdMesh = makeContactShadow(1.38);
      grp.add(shdMesh);
      var shMesh = makeAuraSphere(0x38bdf8, 1.58, 0.24);
      shMesh.position.y = 1.15; shMesh.visible = false;
      grp.add(shMesh);
      var vuMesh = new THREE.Mesh(
        new THREE.RingGeometry(1.20, 1.46, 32),
        new THREE.MeshBasicMaterial({ color: 0xffdf33, transparent: true, opacity: 0.88, side: THREE.DoubleSide })
      );
      vuMesh.rotation.x = -Math.PI / 2; vuMesh.position.y = 0.08; vuMesh.visible = false;
      grp.add(vuMesh);
      var wkMesh = new THREE.Mesh(
        new THREE.RingGeometry(1.12, 1.36, 32),
        new THREE.MeshBasicMaterial({ color: 0xf59e0b, transparent: true, opacity: 0.88, side: THREE.DoubleSide })
      );
      wkMesh.rotation.x = -Math.PI / 2; wkMesh.position.y = 0.08; wkMesh.visible = false;
      grp.add(wkMesh);
      actorGroup.add(grp);
      inst = bossPool[slotKey] = {
        group: grp, model: cl.root, modelKey: modelKey,
        parts: cl.parts, mats: cl.mats,
        shadowMesh: shdMesh,
        shieldMesh: shMesh, vulnMesh: vuMesh, wakeMesh: wkMesh
      };
    }

    var wx = toWorldX(x2d), wz = toWorldZ(y2d);
    var baseSc = (BOSS_SCALE[modelKey] || 1.0) * scaleMul;
    // Dramatic phase transition rear-up scale swell!
    var phaseSwell = opts.phaseBurst ? (1.0 + Math.sin(opts.phaseBurst * Math.PI) * 0.14) : 1.0;
    var rotY = (facing2d !== null && facing2d !== undefined) ? (Math.PI / 2 - facing2d) : 0;

    // Boss Melee Auto-Attack Lunge!
    var swing = opts.meleeSwing || 0;
    var lunge = swing > 0 ? Math.sin((swing / 0.36) * Math.PI) * 0.42 : 0;
    var liftY = opts.liftY || 0;
    inst.group.visible = true;
    inst.group.position.set(wx + Math.sin(rotY) * lunge, 0.04 + liftY, wz + Math.cos(rotY) * lunge);
    inst.model.scale.setScalar(baseSc * phaseSwell);
    inst.model.rotation.y = rotY;

    // Preserve authentic PBR material shading (NO white hit-flash ever!)
    var alpha = opts.alpha !== undefined ? opts.alpha : 1.0;
    for (var mi = 0; mi < inst.mats.length; mi++) {
      var m = inst.mats[mi];
      if (alpha < 0.99) {
        m.transparent = true;
        m.opacity = alpha;
      } else if (m.transparent && m.opacity < 0.78) {
        m.opacity = 0.88;
      }
    }

    inst.shieldMesh.visible = !!opts.shielded;
    if (opts.shielded) inst.shieldMesh.rotation.y = t * 1.4;
    if (inst.shadowMesh) inst.shadowMesh.visible = !opts.hideShadow;
    inst.vulnMesh.visible = !!opts.vuln;
    if (opts.vuln) inst.vulnMesh.scale.setScalar(1.0 + Math.sin(t * 8) * 0.08);
    inst.wakeMesh.visible = !!opts.waking;
    if (opts.waking) inst.wakeMesh.scale.setScalar(1.0 + Math.sin(t * 9) * 0.1);

    // Rich Boss Pose & Limb Animation (Roar / Wing-Flap / Cast / Melee Swing!)
    var pt = inst.parts;
    var isCast = !!opts.casting;
    var isStun = !!opts.stunned;
    var isPhase = opts.phaseBurst > 0;
    var swingAng = swing > 0 ? -Math.sin((swing / 0.36) * Math.PI) * 1.35 : 0;
    if (pt.Anim_Body) {
      var by0 = pt.Anim_Body.userData.baseY;
      if (by0 === undefined) by0 = pt.Anim_Body.userData.baseY = pt.Anim_Body.position.y;
      var fly = /bird|owl|raven|kathris|battalion_2|nythus/i.test(modelKey);
      var rearUp = isPhase ? Math.sin(opts.phaseBurst * Math.PI) * 0.28 : 0;
      pt.Anim_Body.position.y = by0 + Math.sin(t * (fly ? 3.8 : 2.6)) * (fly ? 0.16 : 0.06) + rearUp;
      pt.Anim_Body.rotation.x = isPhase ? -Math.sin(opts.phaseBurst * Math.PI) * 0.22 : (lunge * 0.35);
      pt.Anim_Body.rotation.z = isStun ? Math.sin(t * 14) * 0.12 : Math.sin(t * 1.8) * 0.03;
    }
    var wingSpd = isPhase ? 12.0 : isCast ? 9.5 : 5.4;
    var wingAmp = isPhase ? 0.56 : 0.38;
    if (pt.Anim_WingL) pt.Anim_WingL.rotation.z = Math.sin(t * wingSpd) * wingAmp;
    if (pt.Anim_WingR) pt.Anim_WingR.rotation.z = -Math.sin(t * wingSpd) * wingAmp;
    if (pt.Anim_ArmL) pt.Anim_ArmL.rotation.x = isPhase ? -1.35 : isCast ? -0.95 + Math.sin(t * 10) * 0.18 : Math.sin(t * 3.1) * 0.22;
    if (pt.Anim_ArmR) pt.Anim_ArmR.rotation.x = isPhase ? -1.35 : swing > 0 ? swingAng : isCast ? -0.95 - Math.sin(t * 10) * 0.18 : -Math.sin(t * 3.1) * 0.22;
    if (pt.Anim_Head) pt.Anim_Head.rotation.y = isStun ? Math.sin(t * 10) * 0.42 : Math.sin(t * 1.9) * 0.14;
    return true;
  }

  function syncBosses(g, t) {
    var activeSlots = {};
    var cfg = g.cfg;
    var pBurst = g.phaseFx ? Math.max(0, 1.0 - g.phaseFx.time / g.phaseFx.maxDur) : 0;

    if (cfg.hasCouncilFour) {
      for (var i = 0; i < g.councilNodes.length; i++) {
        var cn = g.councilNodes[i];
        var sk = 'council_' + cn.key;
        activeSlots[sk] = true;
        updateOneBossSlot(sk, 'council_' + cn.key, cn.x, cn.y, 0.94, Math.PI / 2, {
          alpha: cn.hp <= 0 ? 0.28 : 1.0, casting: !!g.boss.cast, phaseBurst: pBurst,
          meleeSwing: i === 1 ? g.boss.meleeSwing : 0
        }, t);
      }
    } else if (g.battalionTrio && g.battalionTrio.length === 3) {
      for (var j = 0; j < g.battalionTrio.length; j++) {
        var tb = g.battalionTrio[j];
        var isAct = tb.state === 'active';
        var isWake = tb.state === 'waking';
        var isDead = tb.state === 'dead' || tb.hp <= 0;
        var bsk = 'bat_' + tb.idx;
        activeSlots[bsk] = true;
        updateOneBossSlot(bsk, 'battalion_' + tb.idx, tb.x, tb.y,
          isDead ? 0.78 : isAct ? 1.06 : isWake ? 0.98 : 0.84,
          isAct ? g.boss.facing : Math.PI / 2,
          {
            alpha: isDead ? 0.22 : isWake ? 0.96 : isAct ? 1.0 : 0.45,
            shielded: isAct && g.boss.shielded,
            waking: isWake,
            casting: isAct && !!g.boss.cast,
            meleeSwing: isAct ? g.boss.meleeSwing : 0,
            phaseBurst: isAct ? pBurst : 0
          }, t);
      }
    } else if (!(cfg.id === 'gloomlurker' && g.gloomSearch && !g.gloomSearch.found)) {
      activeSlots.main = true;
      var mk = (cfg.id === 'gharalis') ? 'gharalis' : resolveBossModelKey(cfg.spriteType, g.boss.subSprite);
      var crocDormant = (cfg.id === 'gharalis' && (!!g.ghostBoss || !!g.ghostFleeing));
      var sylvMounted = (cfg.id === 'sylvestris' && g.partner && g.partner.mounted);
      var mHover = sylvMounted ? (0.28 + Math.sin(t * 3.8) * 0.16) : 0;
      var mainX = g.boss.x, mainY = g.boss.y, mainLift = 0, mainScale = crocDormant ? 0.96 : 1.08;
      if (sylvMounted) {
        var mAnim = g.partner.mountAnim || 0;
        var sx = g.partner.x - Math.cos(g.boss.facing) * 10;
        var sy = g.partner.y - Math.sin(g.boss.facing) * 7;
        if (mAnim > 0) {
          var vProg = 1.0 - Math.min(1.0, mAnim / 0.75);
          var fx0 = g.partner.mountFromX !== undefined ? g.partner.mountFromX : sx;
          var fy0 = g.partner.mountFromY !== undefined ? g.partner.mountFromY : sy;
          mainX = fx0 + (sx - fx0) * vProg;
          mainY = fy0 + (sy - fy0) * vProg;
          mainLift = vProg * (1.48 + mHover) + Math.sin(vProg * Math.PI) * 2.35;
        } else {
          mainX = sx;
          mainY = sy;
          mainLift = 1.48 + mHover;
        }
        mainScale = 0.86;
      }
      updateOneBossSlot('main', mk, mainX, mainY, mainScale, g.boss.facing, {
        alpha: crocDormant ? 0.32 : 1.0,
        shielded: g.boss.shielded,
        vuln: g.boss.vulnTimer > 0 || (cfg.id === 'gharalis' && !crocDormant && g.gharalisUnstable > 0),
        stunned: g.boss.stunnedTimer > 0,
        casting: !crocDormant && !!g.boss.cast,
        meleeSwing: crocDormant ? 0 : (g.boss.meleeSwing || 0),
        phaseBurst: crocDormant ? 0 : pBurst,
        liftY: mainLift,
        hideShadow: sylvMounted
      }, t);
    }

    if (g.partner && (g.partner.visible || g.partner.inSky)) {
      activeSlots.partner = true;
      var pSky = !!g.partner.inSky;
      var pMounted = !!g.partner.mounted;
      var px = pSky ? (CX + Math.cos(t * 0.72) * 230) : g.partner.x;
      var py = pSky ? (CY - 55 + Math.sin(t * 0.72) * 105) : g.partner.y;
      var pFace = pSky ? (t * 0.72 + Math.PI / 2) : pMounted ? g.boss.facing : Math.PI / 2;
      var pLift = pSky ? (7.2 + Math.sin(t * 2.2) * 0.4) : pMounted ? (0.28 + Math.sin(t * 3.8) * 0.16) : (g.partner.diveY || 0);
      updateOneBossSlot('partner', g.partner.modelKey || 'sylvestris_bird', px, py, pSky ? 0.88 : pMounted ? 1.12 : 0.96, pFace, {
        alpha: g.partner.hp <= 0 ? 0.30 : pSky ? 0.72 : 1.0,
        liftY: pLift,
        casting: pMounted && !!g.boss.cast,
        phaseBurst: pBurst
      }, t);
    }
    if (g.mistLurker && !(g.gloomSearch && !g.gloomSearch.found)) {
      activeSlots.mistLurker = true;
      updateOneBossSlot('mistLurker', 'gloomlurker', g.mistLurker.x, g.mistLurker.y, 0.68, 0.2, {}, t);
    }
    if (g.whiteBear && (g.whiteBear.active || g.whiteBear.awakened)) {
      activeSlots.whiteBear = true;
      var wbX = g.whiteBear.active ? g.whiteBear.x : (g.boss.x - 76);
      var wbY = g.whiteBear.active ? g.whiteBear.y : (g.boss.y + 26);
      updateOneBossSlot('whiteBear', 'minderel_bear', wbX, wbY, g.whiteBear.active ? 1.10 : 0.94, g.whiteBear.active ? Math.PI / 2 : -Math.PI / 4, {}, t);
    }
    if (g.owl && g.owl.active) {
      activeSlots.owl = true;
      updateOneBossSlot('owl', 'stillwind_owl', g.owl.x, g.owl.y, 0.90, Math.PI / 2, {}, t);
    }
    if (g.ghostBoss) {
      activeSlots.ghostBoss = true;
      var fleeProg = g.ghostFleeing ? (1.0 - Math.max(0, g.ghostFleeing.timer / g.ghostFleeing.maxTimer)) : 0;
      updateOneBossSlot('ghostBoss', 'kathris', g.ghostBoss.x, g.ghostBoss.y, 1.06 * (1.0 - fleeProg * 0.25), g.ghostFleeing ? -Math.PI / 2 : Math.PI / 2, {
        alpha: 0.85 * (1.0 - fleeProg * 0.65),
        liftY: fleeProg * 6.5,
        phaseBurst: pBurst
      }, t);
    }

    // Dynamic Spell / Phase Lighting Surge!
    if (spellLight) {
      if (g.phaseFx) {
        var pf = Math.sin((g.phaseFx.time / g.phaseFx.maxDur) * Math.PI);
        spellLight.intensity = 5.2 * pf;
        spellLight.position.set(toWorldX(g.boss.x), 3.6, toWorldZ(g.boss.y));
        spellLight.color.set(g.phaseFx.color || '#fbbf24');
      } else if (g.boss.cast) {
        spellLight.intensity = 3.0 + Math.sin(t * 14) * 0.9;
        spellLight.position.set(toWorldX(g.boss.x), 2.8, toWorldZ(g.boss.y));
        spellLight.color.setHex(g.boss.cast.interruptible ? 0x38bdf8 : 0xff595e);
      } else {
        spellLight.intensity *= 0.86;
      }
    }

    for (var s in bossPool) {
      if (!activeSlots[s]) bossPool[s].group.visible = false;
    }
  }

  function syncAddsAndProps(g, t) {
    var activeIds = {};
    var adds = g.adds || [];
    for (var i = 0; i < adds.length; i++) {
      var ad = adds[i];
      if (ad.hiddenInFog) continue;
      var id = String(ad.id || ('ad_' + i));
      var mk = resolveAddModelKey(ad);
      activeIds[id] = true;
      var inst = addPool[id];
      if (!inst || inst.modelKey !== mk) {
        if (inst) {
          inst.group.visible = false;
          if (!addFreePool[inst.modelKey]) addFreePool[inst.modelKey] = [];
          addFreePool[inst.modelKey].push(inst);
        }
        if (addFreePool[mk] && addFreePool[mk].length > 0) {
          inst = addPool[id] = addFreePool[mk].pop();
        } else {
          var tmpl = mk === 'boss_bandalar' ? bossTemplates.bandalar
            : mk === 'boss_feral_bear' ? bossTemplates.minderel_bear
            : unitTemplates[mk];
          if (!tmpl) continue;
          var grp = new THREE.Group();
          var isFeralBear = mk === 'boss_feral_bear';
          var isBandalarRider = mk === 'boss_bandalar';
          var isMistHorror = mk === 'add_horror';
          var cl = cloneModel(tmpl, isFeralBear, false);
          var addSc = isBandalarRider ? 0.88 : isMistHorror ? 1.04 : isFeralBear ? 0.78 : 0.70;
          cl.root.scale.set(addSc, addSc, addSc);
          if (isFeralBear) {
            for (var fm = 0; fm < cl.mats.length; fm++) {
              var mat = cl.mats[fm];
              if (mat && mat.color) mat.color.multiply(new THREE.Color(0.55, 0.22, 0.18));
              if (mat && mat.emissive) { mat.emissive.setHex(0x991b1b); mat.emissiveIntensity = 0.45; }
            }
          }
          grp.add(cl.root);
          grp.add(makeContactShadow(isBandalarRider ? 0.96 : isMistHorror ? 0.88 : isFeralBear ? 0.76 : 0.50));
          actorGroup.add(grp);
          inst = addPool[id] = { group: grp, model: cl.root, modelKey: mk, parts: cl.parts };
        }
      }
      inst.group.visible = true;
      inst.group.position.set(toWorldX(ad.x), 0.02, toWorldZ(ad.y));
      inst.group.scale.setScalar((g.cfg && g.cfg.id === 'kathris') ? 0.80 : 1.0);
      if (inst.parts.Anim_Body) {
        var by = inst.parts.Anim_Body.userData.baseY;
        if (by === undefined) by = inst.parts.Anim_Body.userData.baseY = inst.parts.Anim_Body.position.y;
        inst.parts.Anim_Body.position.y = by + Math.sin(t * 6.5 + i) * 0.08;
      }
    }
    for (var aid in addPool) {
      if (!activeIds[aid]) {
        var dead = addPool[aid];
        dead.group.visible = false;
        if (!addFreePool[dead.modelKey]) addFreePool[dead.modelKey] = [];
        addFreePool[dead.modelKey].push(dead);
        delete addPool[aid];
      }
    }

    // #13 Shaman Grounding Totem
    var showTotem = (g.cfg.id === 'wild_king' && (g.boss.subSprite === 'lizard' || g.boss.subSprite === 'wild') && g.squad[1]);
    if (showTotem && unitTemplates.add_totem) {
      if (!totemInst) {
        var clT = cloneModel(unitTemplates.add_totem, false, false);
        clT.root.scale.set(0.78, 0.78, 0.78);
        actorGroup.add(clT.root);
        totemInst = clT.root;
      }
      totemInst.visible = true;
      totemInst.position.set(toWorldX(g.squad[1].x + 34), 0.02, toWorldZ(g.squad[1].y + 8));
      totemInst.rotation.y = t * 1.4;
    } else if (totemInst) {
      totemInst.visible = false;
    }

    // 3D Glowing Spell Projectiles (Warlock Chaos Bolt / Incinerate + Raid Bubbles!)
    var bubbles = g.bubbles || [];
    while (bubbleMeshes.length < bubbles.length) {
      var bGrp = new THREE.Group();
      var bCore = new THREE.Mesh(sharedBubbleGeo, new THREE.MeshBasicMaterial({ color: 0xffdf33 }));
      var bHalo = new THREE.Sprite(new THREE.SpriteMaterial({
        map: glowTex, color: 0xa855f7, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false
      }));
      bHalo.scale.set(0.95, 0.95, 1);
      bHalo.visible = false;
      bGrp.add(bCore, bHalo);
      bGrp.userData = { core: bCore, halo: bHalo };
      actorGroup.add(bGrp);
      bubbleMeshes.push(bGrp);
    }
    for (var bi = 0; bi < bubbleMeshes.length; bi++) {
      if (bi < bubbles.length) {
        var bb = bubbles[bi];
        var bm = bubbleMeshes[bi];
        bm.visible = true;
        var yH = bb.spellKind === 'chaos_bolt' ? 0.96 : 0.80;
        bm.position.set(toWorldX(bb.x), yH, toWorldZ(bb.y));
        var bSc = bb.spellKind === 'chaos_bolt' ? 2.45 : bb.spellKind === 'incinerate' ? 1.50 : ((bb.r || 6) / 6.4);
        bm.userData.core.scale.setScalar(bSc);
        bm.userData.core.material.color.set(bb.color || '#ffdf33');
        if (bb.spellKind === 'chaos_bolt' || bb.spellKind === 'incinerate') {
          bm.userData.halo.visible = true;
          bm.userData.halo.material.color.set(bb.spellKind === 'chaos_bolt' ? '#a855f7' : '#f97316');
          var hSc = bb.spellKind === 'chaos_bolt' ? (1.55 + Math.sin(t * 20) * 0.18) : 0.95;
          bm.userData.halo.scale.set(hSc, hSc, 1);
        } else {
          bm.userData.halo.visible = false;
        }
      } else {
        bubbleMeshes[bi].visible = false;
      }
    }
  }

  // --- Real 3D Boss Spell VFX, Melee Slashes, Beams & Phase Transition Pillars! ---

  function ensurePoolMesh(pool, idx, factory) {
    while (pool.length <= idx) {
      var obj = factory();
      vfxGroup.add(obj);
      pool.push(obj);
    }
    return pool[idx];
  }

  function sync3DSpellVfx(g, t) {
    var bx = toWorldX(g.boss.x), bz = toWorldZ(g.boss.y);

    // 1. Boss Casting Runic Magic Circle + 3D Frontal Cone Breath!
    if (g.boss.cast) {
      var c = g.boss.cast;
      var prog = Math.min(1, c.elapsed / Math.max(0.01, c.dur));
      castRuneGroup.visible = true;
      castRuneGroup.position.set(bx, 0, bz);
      var colHex = c.interruptible ? 0x38bdf8 : (c.cone ? 0xff4d4d : c.losFrom ? 0xc084fc : 0xfbbf24);
      castRuneGroup.userData.outer.material.color.setHex(colHex);
      castRuneGroup.userData.outer.rotation.z = t * 1.6;
      castRuneGroup.userData.inner.rotation.z = -t * 2.5;
      castRuneGroup.scale.setScalar(0.85 + prog * 0.35);

      if (c.cone) {
        coneMesh.visible = true;
        coneMesh.position.set(bx, 0.14, bz);
        var radW = c.cone.radius / PX;
        coneMesh.scale.set(radW, radW, 1);
        coneMesh.rotation.set(-Math.PI / 2, 0, -g.boss.facing);
        coneMesh.material.color.set(c.cone.color || '#ff3b5c');
        coneMesh.material.opacity = 0.24 + prog * 0.42;
      } else {
        coneMesh.visible = false;
      }
    } else {
      castRuneGroup.visible = false;
      coneMesh.visible = false;
    }

    // 2. #8 Anara 3D Central Moonwell (Dark -> Light in P1, Surge in Transition, Light -> Dark in P2, Black Hole in P3!)
    if (moonwellGroup && g.cfg && g.cfg.id === 'anara' && g.anaraMoonwell) {
      var mw = g.anaraMoonwell;
      var mwu = moonwellGroup.userData;
      if (mw.phase === 3 || g.anaraSingularityTimer > 0) {
        moonwellGroup.visible = false;
      } else {
        moonwellGroup.visible = true;
        moonwellGroup.position.set(0, 0, 0);
        mwu.ring.rotation.z = (mw.phase === 2 ? -1 : 1) * t * (mw.phase === 1.5 ? 2.8 : 0.9);
        if (mw.phase === 1) {
          // Dark -> Bright Lunar Light filling up!
          var p1 = Math.max(0, Math.min(1, mw.progress));
          mwu.disc.material.color.setRGB(0.28 + p1 * 0.68, 0.22 + p1 * 0.74, 0.55 + p1 * 0.45);
          mwu.disc.material.opacity = 0.24 + p1 * 0.48;
          mwu.ring.material.color.setRGB(0.45 + p1 * 0.55, 0.50 + p1 * 0.48, 0.95);
          mwu.ring.material.opacity = 0.35 + p1 * 0.50;
          mwu.beam.material.color.setHex(0xe0f2fe);
          mwu.beam.material.opacity = 0.04 + p1 * 0.24;
          var s1 = 0.55 + p1 * 0.52;
          mwu.disc.scale.set(s1, s1, 1);
          mwu.beam.scale.set(0.65 + p1 * 0.45, 1, 0.65 + p1 * 0.45);
        } else if (mw.phase === 1.5) {
          // Full blazing lunar light during 3-wave AOE transition!
          var pulM = 1.0 + Math.sin(t * 12) * 0.1;
          mwu.disc.material.color.setHex(0xf0f9ff);
          mwu.disc.material.opacity = 0.85;
          mwu.ring.material.color.setHex(0xffdf33);
          mwu.ring.material.opacity = 0.92;
          mwu.beam.material.color.setHex(0xbae6fd);
          mwu.beam.material.opacity = 0.42 + Math.sin(t * 10) * 0.12;
          mwu.disc.scale.set(1.12 * pulM, 1.12 * pulM, 1);
          mwu.beam.scale.set(1.25 * pulM, 1, 1.25 * pulM);
        } else {
          // P2: Bright Light -> Consumed by Eclipse Shadow!
          var p2 = Math.max(0, Math.min(1, mw.progress));
          mwu.disc.material.color.setRGB(0.85 - p2 * 0.62, 0.92 - p2 * 0.84, 1.0 - p2 * 0.42);
          mwu.disc.material.opacity = 0.68 - p2 * 0.14;
          mwu.ring.material.color.setRGB(0.75 - p2 * 0.15, 0.85 - p2 * 0.62, 1.0 - p2 * 0.05);
          mwu.ring.material.opacity = 0.72;
          mwu.beam.material.color.setHex(p2 > 0.55 ? 0x7c3aed : 0xa78bfa);
          mwu.beam.material.opacity = 0.16 + p2 * 0.22;
          mwu.disc.scale.set(1.05, 1.05, 1);
          mwu.beam.scale.set(0.95 + p2 * 0.25, 1, 0.95 + p2 * 0.25);
        }
      }
    } else if (moonwellGroup) {
      moonwellGroup.visible = false;
    }

    // 2.5 #8 Anara 3D Singularity Black Hole Vortex (P3!)
    if (g.anaraSingularityTimer > 0) {
      singularityGroup.visible = true;
      singularityGroup.position.set(0, 0, 0);
      singularityGroup.userData.halo.rotation.z = t * 5.2;
      singularityGroup.userData.disc.rotation.z = -t * 3.8;
      var pul = 0.94 + Math.sin(t * 10) * 0.06;
      singularityGroup.scale.set(pul, pul, pul);
    } else {
      singularityGroup.visible = false;
    }

    // 3. #11 Council 3D Spinning Emerald Hurricane Funnel!
    if (g.councilHurricaneTimer > 0 && g.councilHurricaneSpot) {
      var hs = g.councilHurricaneSpot;
      hurricaneGroup.visible = true;
      hurricaneGroup.position.set(toWorldX(hs.x), 0.04, toWorldZ(hs.y));
      hurricaneGroup.rotation.y = t * 5.2;
      var hsSc = (hs.r || 135) / 135;
      hurricaneGroup.scale.set(hsSc, 1.0 + Math.sin(t * 4) * 0.08, hsSc);
    } else {
      hurricaneGroup.visible = false;
    }

    // 4. 3D Glowing Radial Orbs (#3 Astrea) & Boomerangs (#7/#9)
    var orbCount = 0;
    var haz = g.hazards || [];
    for (var hi = 0; hi < haz.length; hi++) {
      var h = haz[hi];
      if (h.kind === 'radial_orb' || h.kind === 'boomerang') {
        var om = ensurePoolMesh(orbPool, orbCount++, function () {
          var grp = new THREE.Group();
          var core = new THREE.Mesh(sharedOrbGeo, new THREE.MeshBasicMaterial({ color: 0xe879f9 }));
          var sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xe879f9, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false }));
          sp.scale.set(1.8, 1.8, 1);
          grp.add(core, sp);
          grp.userData = { core: core, sp: sp };
          return grp;
        });
        om.visible = true;
        om.position.set(toWorldX(h.x), 0.92, toWorldZ(h.y));
        var oc = h.kind === 'boomerang' ? 0x38bdf8 : 0xe879f9;
        om.userData.core.material.color.setHex(oc);
        om.userData.sp.material.color.setHex(oc);
      }
    }
    for (var oi = orbCount; oi < orbPool.length; oi++) orbPool[oi].visible = false;

    // 5. 3D Volumetric Beams (Lightning, Wild Spirit Fixate Beams, Healer Beams, Boss Bolts!)
    var bIdx = 0;
    var allBeams = (g.beams || []).slice();
    var vlist = g.vfx3d || [];
    for (var vi = 0; vi < vlist.length; vi++) {
      var vf = vlist[vi];
      if (vf.kind === 'heal_beam' || vf.kind === 'boss_bolt') allBeams.push(vf);
    }
    for (var k = 0; k < allBeams.length; k++) {
      var bm = allBeams[k];
      var fx = toWorldX(bm.fromX), fz = toWorldZ(bm.fromY);
      var tx = toWorldX(bm.toX), tz = toWorldZ(bm.toY);
      var mesh = ensurePoolMesh(beamPool, bIdx++, function () {
        return new THREE.Mesh(
          sharedBeamGeo,
          new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false })
        );
      });
      mesh.visible = true;
      tmpVecA.set(fx, 0.92, fz);
      tmpVecB.set(tx, 0.92, tz);
      if (bm.kind === 'boss_bolt') {
        var frac = 1.0 - Math.max(0, bm.life / bm.maxLife);
        mesh.position.copy(tmpVecA).lerp(tmpVecB, frac);
        mesh.scale.set(2.4, 0.55, 2.4);
        mesh.quaternion.identity();
        mesh.material.color.set(bm.color || '#c084fc');
        mesh.material.opacity = 0.95;
      } else {
        tmpVecDir.subVectors(tmpVecB, tmpVecA);
        var len = Math.max(0.05, tmpVecDir.length());
        mesh.position.copy(tmpVecA).addScaledVector(tmpVecDir, 0.5);
        mesh.scale.set(bm.kind === 'heal_beam' ? 0.65 : 1.1, len, bm.kind === 'heal_beam' ? 0.65 : 1.1);
        mesh.quaternion.setFromUnitVectors(tmpVecUp, tmpVecDir.normalize());
        mesh.material.color.set(bm.color || '#38bdf8');
        mesh.material.opacity = bm.kind === 'heal_beam' ? 0.55 : 0.85;
      }
    }
    for (var bk = bIdx; bk < beamPool.length; bk++) beamPool[bk].visible = false;

    // 6.5. #6 Kathris Soul Rip: Swirling 3D Violet Energy Ribbons orbiting around every targeted unit!
    var srIdx = 0;
    var squadList = g.squad || [];
    for (var si = 0; si < squadList.length; si++) {
      var su = squadList[si];
      var sDeb = null;
      if (su.debuffs) {
        for (var di = 0; di < su.debuffs.length; di++) {
          if (su.debuffs[di].kind === 'soul_rip') { sDeb = su.debuffs[di]; break; }
        }
      }
      if (!sDeb) continue;
      var rib = ensurePoolMesh(soulRibbonPool, srIdx++, function () {
        var grp = new THREE.Group();
        var specs = [
          { r: 0.66, tube: 0.036, col: 0xc084fc, y: 0.52, rx: 1.18, rz: 0.35, arc: Math.PI * 1.65 },
          { r: 0.78, tube: 0.032, col: 0xa855f7, y: 0.78, rx: 1.38, rz: -0.48, arc: Math.PI * 1.55 },
          { r: 0.56, tube: 0.028, col: 0xf0abfc, y: 1.05, rx: 1.05, rz: 0.55, arc: Math.PI * 1.45 }
        ];
        var strands = [];
        for (var k = 0; k < specs.length; k++) {
          var sp = specs[k];
          var m = new THREE.Mesh(
            new THREE.TorusGeometry(sp.r, sp.tube, 8, 28, sp.arc),
            new THREE.MeshBasicMaterial({ color: sp.col, transparent: true, opacity: 0.92, blending: THREE.AdditiveBlending, depthWrite: false })
          );
          m.position.y = sp.y;
          m.rotation.set(sp.rx, 0, sp.rz);
          grp.add(m);
          strands.push(m);
        }
        grp.userData = { strands: strands };
        return grp;
      });
      rib.visible = true;
      rib.position.set(toWorldX(su.x), 0.04, toWorldZ(su.y));
      var urg = 1.0 - Math.max(0, Math.min(1, sDeb.dur / Math.max(0.1, sDeb.maxDur)));
      var spin = t * (4.8 + urg * 8.5) + si * 1.3;
      var st = rib.userData.strands;
      st[0].rotation.y = spin;
      st[0].rotation.z = 0.35 + Math.sin(spin * 0.7) * 0.22;
      st[1].rotation.y = -spin * 1.25;
      st[1].rotation.z = -0.48 + Math.cos(spin * 0.6) * 0.25;
      st[2].rotation.y = spin * 1.55;
      st[2].position.y = 0.95 + Math.sin(spin * 0.9) * 0.16;
      var pulseSc = 1.0 + Math.sin(t * (10 + urg * 12)) * 0.08;
      rib.scale.set(pulseSc, 1.0, pulseSc);
    }
    for (var rk2 = srIdx; rk2 < soulRibbonPool.length; rk2++) soulRibbonPool[rk2].visible = false;

    // 7. Transient 3D VFX Bursts: Phase Pillars, Shockwaves, Pillar Strikes, Melee Slashes, Cone Bursts!
    var vIdx = 0;
    for (var vj = 0; vj < vlist.length; vj++) {
      var fxItem = vlist[vj];
      if (fxItem.kind === 'heal_beam' || fxItem.kind === 'boss_bolt') continue;
      var prog2 = 1.0 - Math.max(0, fxItem.life / fxItem.maxLife);
      var fade = Math.max(0, 1.0 - prog2);
      var vx = toWorldX(fxItem.x), vz = toWorldZ(fxItem.y);

      var holder = ensurePoolMesh(vfxInstPool, vIdx++, function () {
        var grp = new THREE.Group();
        var ring = new THREE.Mesh(
          new THREE.RingGeometry(0.76, 1.0, 32),
          new THREE.MeshBasicMaterial({ color: 0xffdf33, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })
        );
        ring.rotation.x = -Math.PI / 2;
        ring.position.y = 0.14;
        var pillar = new THREE.Mesh(
          new THREE.CylinderGeometry(0.65, 0.95, 11.0, 16, 1, true),
          new THREE.MeshBasicMaterial({ color: 0xffdf33, transparent: true, opacity: 0.45, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })
        );
        pillar.position.y = 5.5;
        var slash = new THREE.Mesh(
          new THREE.RingGeometry(0.55, 1.12, 16, 1, -0.95, 1.90),
          new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })
        );
        slash.rotation.x = -Math.PI / 2;
        slash.position.y = 0.88;
        grp.add(ring, pillar, slash);
        grp.userData = { ring: ring, pillar: pillar, slash: slash };
        return grp;
      });
      holder.visible = true;
      holder.position.set(vx, 0, vz);
      var u = holder.userData;
      u.ring.visible = false;
      u.pillar.visible = false;
      u.slash.visible = false;

      if (fxItem.kind === 'phase_pillar') {
        u.pillar.visible = true;
        u.pillar.material.color.set(fxItem.color || '#fbbf24');
        u.pillar.material.opacity = fade * 0.52;
        var ps = 1.0 + prog2 * 1.4;
        u.pillar.scale.set(ps, 1.0, ps);
        u.ring.visible = true;
        u.ring.material.color.set(fxItem.color || '#fbbf24');
        u.ring.material.opacity = fade * 0.92;
        var rs = 0.8 + prog2 * 6.5;
        u.ring.scale.set(rs, rs, 1);
      } else if (fxItem.kind === 'pillar_strike' || fxItem.kind === 'shockwave') {
        var rW = (fxItem.radius || 90) / PX;
        u.ring.visible = true;
        u.ring.material.color.set(fxItem.color || '#ff595e');
        u.ring.material.opacity = fade * 0.90;
        var sR = Math.max(0.3, rW * (0.35 + prog2 * 0.95));
        u.ring.scale.set(sR, sR, 1);
        if (fxItem.kind === 'pillar_strike') {
          u.pillar.visible = true;
          u.pillar.material.color.set(fxItem.color || '#ff595e');
          u.pillar.material.opacity = fade * 0.58;
          u.pillar.scale.set(rW * 0.42, 1.0, rW * 0.42);
        }
      } else if (fxItem.kind === 'melee_slash' || fxItem.kind === 'cone_burst') {
        u.slash.visible = true;
        u.slash.material.color.set(fxItem.color || '#fde047');
        u.slash.material.opacity = fade * 0.92;
        var sc2 = fxItem.kind === 'cone_burst' ? ((fxItem.radius || 150) / PX) : ((fxItem.scale || 1.1) + prog2 * 0.55);
        u.slash.scale.set(sc2, sc2, 1);
        var ang = fxItem.kind === 'cone_burst' ? (fxItem.facing || 0) : (fxItem.angle || 0);
        u.slash.rotation.set(-Math.PI / 2, 0, -ang + (prog2 - 0.5) * 0.9);
      }
    }
    for (var vk = vIdx; vk < vfxInstPool.length; vk++) vfxInstPool[vk].visible = false;
  }

  // --- Studio 3D Boss Portraits for Menu ---

  function initPortraitStudio() {
    if (portraitRenderer || typeof THREE === 'undefined') return;
    try {
      portraitRenderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
      portraitRenderer.setSize(192, 192, false);
      portraitRenderer.outputEncoding = THREE.sRGBEncoding;
      portraitRenderer.toneMapping = THREE.ACESFilmicToneMapping;
      portraitRenderer.toneMappingExposure = 1.25;
      portraitScene = new THREE.Scene();
      portraitCam = new THREE.PerspectiveCamera(32, 1, 0.1, 40);
      portraitCam.position.set(1.15, 2.25, 4.65);
      portraitCam.lookAt(0, 1.05, 0);
      portraitScene.add(new THREE.HemisphereLight(0xd8f0ff, 0x202638, 0.85));
      var k = new THREE.DirectionalLight(0xfff1d0, 1.85);
      k.position.set(-3, 5, 4);
      portraitScene.add(k);
      var rl = new THREE.DirectionalLight(0x5eead4, 1.25);
      rl.position.set(4, 3, -4);
      portraitScene.add(rl);
    } catch (e) {
      portraitRenderer = null;
    }
  }

  function disposePortraitStudio() {
    if (!portraitRenderer) return;
    try { portraitRenderer.dispose(); } catch (e) {}
    portraitRenderer = null;
    portraitScene = null;
    portraitCam = null;
  }

  function renderPortraitNow(modelKey, isUnit) {
    var cacheKey = (isUnit ? 'u:' : 'b:') + modelKey;
    if (portraitDataUrls[cacheKey]) return portraitDataUrls[cacheKey];
    var tmpl = isUnit ? unitTemplates[modelKey] : bossTemplates[modelKey];
    if (!tmpl) return null;
    initPortraitStudio();
    if (!portraitRenderer) return null;
    var cl = cloneModel(tmpl, false, false);
    var root = cl.root;
    var box = new THREE.Box3().setFromObject(root);
    var size = new THREE.Vector3(), center = new THREE.Vector3();
    box.getSize(size); box.getCenter(center);
    var maxDim = Math.max(size.x, size.y, size.z, 0.5);
    var sc = 2.35 / maxDim;
    root.scale.setScalar(sc);
    root.position.set(-center.x * sc, -center.y * sc + 0.98, -center.z * sc);
    root.rotation.y = -0.35;
    portraitScene.add(root);
    portraitRenderer.render(portraitScene, portraitCam);
    var url = portraitRenderer.domElement.toDataURL('image/png');
    portraitScene.remove(root);
    portraitDataUrls[cacheKey] = url;
    return url;
  }

  function flushPortraitQueue() {
    if (portraitQueue.length === 0) return;
    var remaining = [];
    for (var i = 0; i < portraitQueue.length; i++) {
      var item = portraitQueue[i];
      var ready = item.isUnit ? !!unitTemplates[item.key] : !!bossTemplates[item.key];
      if (ready) {
        var url = renderPortraitNow(item.key, item.isUnit);
        if (url && item.cb) item.cb(url);
      } else {
        remaining.push(item);
      }
    }
    portraitQueue = remaining;
    if (portraitQueue.length === 0 && active) disposePortraitStudio();
  }

  function requestPortrait(spriteType, subSprite, cb) {
    if (!inited) init();
    var key = resolveBossModelKey(spriteType, subSprite);
    var cacheKey = 'b:' + key;
    if (portraitDataUrls[cacheKey]) { cb(portraitDataUrls[cacheKey]); return; }
    portraitQueue.push({ key: key, isUnit: false, cb: cb });
    if (bossTemplates[key]) flushPortraitQueue();
    else loadBossModel(key);
  }

  function requestHeroPortrait(specOrCb, cbOpt) {
    var spec = typeof specOrCb === 'string' ? specOrCb : 'ranged';
    var cb = typeof specOrCb === 'function' ? specOrCb : cbOpt;
    if (!cb) return;
    if (!inited) init();
    var unitKey = spec === 'melee' ? 'hero_shaman' : 'hero_warlock';
    var cacheKey = 'u:' + unitKey;
    if (portraitDataUrls[cacheKey]) { cb(portraitDataUrls[cacheKey]); return; }
    portraitQueue.push({ key: unitKey, isUnit: true, cb: cb });
    if (unitTemplates[unitKey]) flushPortraitQueue();
    else loadUnit(unitKey);
  }

  // --- Public API ---

  function canRender(cfg) {
    if (!inited) init();
    if (!renderer) return false;
    var k = variantFor(cfg);
    if (!arenas[k]) { preloadForBoss(cfg); return false; }
    return true;
  }

  function has3DActors(g) { return !!(active && renderer && g && unitTemplates.hero_player && unitTemplates.hero_tank); }
  function has3DHero(u) { return !!(active && renderer && u && unitTemplates[heroRoleKey(u)]); }
  function has3DBoss(st, sub) { return !!(active && renderer && bossTemplates[resolveBossModelKey(st, sub)]); }
  function has3DAdd(ad) { return !!(active && renderer && ad && unitTemplates[resolveAddModelKey(ad)]); }
  function has3DTotem() { return !!(active && renderer && unitTemplates.add_totem); }

  function setActive(on) {
    if (!renderer) return;
    active = !!on;
    renderer.domElement.style.display = active ? 'block' : 'none';
    if (active && portraitQueue.length === 0) disposePortraitStudio();
  }

  function render(g) {
    if (!renderer || !g) return;
    var k = variantFor(g.cfg);
    if (!arenas[k]) { preloadForBoss(g.cfg); return; }
    if (curArenaKey !== k) {
      for (var rk in arenas) arenas[rk].visible = (rk === k);
      curArenaKey = k;
      evictOldArenas(k);
    }

    var pr = arenaProps[k];
    if (pr) {
      if (pr.bridge) pr.bridge.visible = (g.cfg.id === 'anara');
      if (pr.northPillar) pr.northPillar.visible = (g.cfg.id === 'sylvestris');
    }

    var pal = PAL[k] || PAL.summit_grove;
    if (appliedPalKey !== k) {
      appliedPalKey = k;
      scene.background.setHex(pal.sky);
      if (scene.fog) scene.fog.color.setHex(pal.sky);
      if (horizonMesh) horizonMesh.material.color.setHex(pal.horizon || pal.sky);
      sun.color.setHex(pal.sun);
      sun.intensity = pal.sunInt || 1.65;
      hemi.color.setHex(pal.hemiSky);
      hemi.groundColor.setHex(pal.hemiGround);
      fill.color.setHex(pal.fill);
      if (rim) rim.color.setHex(pal.rim || 0xffe090);
      if (moonSprite) {
        moonSprite.material.color.setHex(pal.moon);
        moonSprite.visible = (k === 'snow_eclipse' || k === 'snow_cliff' || k === 'dream_canopy' || k === 'crypt');
      }
      if (godRayGroup) {
        for (var rc0 = 0; rc0 < godRayGroup.children.length; rc0++) {
          godRayGroup.children[rc0].material.color.setHex(pal.ray || 0xffdf99);
        }
      }
    }

    var t = g.elapsed || 0;
    // Animate volumetric god-rays gently
    if (godRayGroup) {
      for (var ri = 0; ri < godRayGroup.children.length; ri++) {
        var ray = godRayGroup.children[ri];
        ray.material.opacity = ray.userData.baseOp * (0.78 + 0.28 * Math.sin(t * 0.85 + ray.userData.phase));
      }
    }

    // Subtle epic phase-transition camera punch (returns cleanly to zoom=1.0 so coordinates stay pixel-locked!)
    var camZoom = 1.0;
    if (g.phaseFx && g.phaseFx.style !== 'intro') {
      camZoom = 1.0 + Math.sin((g.phaseFx.time / g.phaseFx.maxDur) * Math.PI) * 0.032;
    }
    if (Math.abs(camera.zoom - camZoom) > 0.0005) {
      camera.zoom = camZoom;
      camera.updateProjectionMatrix();
    }

    // Flicker brazier flames & additive halos
    var fl = arenaFlames[k];
    if (fl) {
      for (var i = 0; i < fl.mats.length; i++) {
        fl.mats[i].emissiveIntensity = 1.7 + 0.5 * Math.sin(t * 7.5 + i * 1.8);
      }
      for (var j = 0; j < fl.sprites.length; j++) {
        var gs = fl.sprites[j];
        var s = gs.base * (0.86 + 0.20 * Math.sin(t * 6.4 + gs.phase));
        gs.sprite.scale.set(s, s, 1);
        gs.sprite.material.opacity = 0.72 + 0.20 * Math.sin(t * 8.2 + gs.phase);
      }
    }

    // Animated Water Caustics + #5 Gharalis Dynamic Boiling Water!
    var ws = arenaWaters[k];
    if (ws && ws.length > 0) {
      var boiling = (g.waterBoilTimer > 0);
      for (var wi = 0; wi < ws.length; wi++) {
        var wm = ws[wi].mat;
        if (wm.map) {
          wm.map.offset.x = (t * (boiling ? 0.16 : 0.035)) % 1;
          wm.map.offset.y = (t * (boiling ? 0.12 : 0.024)) % 1;
        }
        if (ws[wi].isMoat) {
          if (boiling) {
            wm.color.setHex(0xff3c22);
            wm.emissive.setHex(0xdc2626);
            wm.emissiveIntensity = 1.4 + 0.4 * Math.sin(t * 13);
          } else {
            wm.color.setHex(0xffffff);
            wm.emissive.setHex(0x167996);
            wm.emissiveIntensity = 0.52;
          }
        }
      }
    }

    syncHeroes(g, t);
    syncBosses(g, t);
    syncAddsAndProps(g, t);
    sync3DSpellVfx(g, t);
    updateEnvParticles(pal, t);

    renderer.render(scene, camera);
  }

  window.HYJAL3D = {
    init: init,
    canRender: canRender,
    has3DActors: has3DActors,
    has3DHero: has3DHero,
    has3DBoss: has3DBoss,
    has3DAdd: has3DAdd,
    has3DTotem: has3DTotem,
    preloadForBoss: preloadForBoss,
    requestPortrait: requestPortrait,
    requestHeroPortrait: requestHeroPortrait,
    setActive: setActive,
    render: render
  };
})();

