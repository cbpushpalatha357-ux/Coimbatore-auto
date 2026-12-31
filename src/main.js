/**
 * main.js – Coimbatore Auto (Real-World Gandhipuram 3D Driving Game)
 * Mirrors the exact Mumbai Auto cockpit feel, yellow chevron OSM route guidance,
 * circular sepia minimap, marigold garland & nimbu-mirchi charm, Tamil/English signage,
 * passenger mood & banter, and real OpenStreetMap Gandhipuram streets.
 */

import * as THREE from 'three';
import { OSMImporter } from './geo/OSMImporter.js';
import { GandhipuramWorld, TIME_MOODS } from './world/GandhipuramWorld.js';
import { CoimbatoreTrafficRules } from './traffic/TrafficPoliceAndRules.js';
import { AutoRickshaw } from './vehicle/AutoRickshaw.js';
import { Cockpit3D } from './vehicle/Cockpit3D.js';
import { VehiclePhysics } from './vehicle/VehiclePhysics.js';
import { VehicleController } from './vehicle/VehicleController.js';
import { CameraManager } from './camera/CameraManager.js';
import { TrafficManager } from './traffic/TrafficManager.js';
import { PedestrianManager } from './pedestrians/PedestrianManager.js';
import { AssetPropLoader } from './procedural/AssetPropLoader.js';
import { RoadsideStallGenerator } from './procedural/RoadsideStallGenerator.js';
import { PassengerManager } from './missions/PassengerManager.js';
import { RoadRouteRenderer } from './missions/RoadRouteRenderer.js';
import { MissionManager } from './missions/MissionManager.js';
import { PerformanceManager } from './systems/PerformanceManager.js';
import { SaveSystem } from './systems/SaveSystem.js';
import { MainMenu } from './ui/MainMenu.js';
import { GameHUD } from './ui/GameHUD.js';

function detectSoftwareGl() {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
}

async function bootstrap() {
  document.body.dataset.state = 'loading';
  const uiRoot = document.getElementById('ui-root');
  const canvas = document.getElementById('game-canvas');
  const isSoftwareGl = detectSoftwareGl();
  const isMobile = window.matchMedia?.('(pointer: coarse)')?.matches || window.innerWidth <= 900;
  const autostart = new URLSearchParams(window.location.search).get('autostart') === '1';

  const loader = document.createElement('div');
  loader.className = 'loading-overlay';
  loader.innerHTML = `
    <div class="loading-title">Coimbatore Auto</div>
    <div class="loading-sub" id="load-msg">Loading Gandhipuram streets &amp; buildings…</div>
  `;
  uiRoot.appendChild(loader);
  const setLoadMsg = (msg) => { loader.querySelector('#load-msg').textContent = msg; };

  try {
    const dataset = await OSMImporter.loadCachedDataset('/data/gandhipuram.json');
    setLoadMsg(`Building ${dataset.roads.length} real roads & ${dataset.buildings.length} buildings…`);

    const saveSystem = new SaveSystem();
    const perf = new PerformanceManager(saveSystem.data.quality);

    const renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance'
    });
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(isSoftwareGl || isMobile ? 1 : Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.shadowMap.enabled = !isSoftwareGl && !isMobile && perf.getPreset().shadows;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    // WebGL context-loss & restore recovery (prevents stuck black screen on GPU hiccups / mobile tab switching!)
    let contextLost = false;
    canvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      contextLost = true;
      if (hud) hud.showToast('Restoring graphics…', '#facc15');
    });
    canvas.addEventListener('webglcontextrestored', () => {
      contextLost = false;
      world.updateEnvironment(renderer, saveSystem.data.timeOfDay, true);
      scene.traverse((obj) => {
        if (!obj.material) return;
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const m of mats) {
          if (m.map) m.map.needsUpdate = true;
          if (m.bumpMap) m.bumpMap.needsUpdate = true;
          if (m.roughnessMap) m.roughnessMap.needsUpdate = true;
          if (m.emissiveMap) m.emissiveMap.needsUpdate = true;
          m.needsUpdate = true;
        }
      });
      if (hud) hud.showToast('Graphics restored!', '#22c55e');
    });

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xf4c28f);
    scene.fog = new THREE.Fog(0xdfbfa0, 260, 740);

    const camera = new THREE.PerspectiveCamera(68, window.innerWidth / window.innerHeight, 0.15, 1800);
    scene.add(camera);
    const cameraManager = new CameraManager(camera);
    cameraManager.setMode(autostart ? 'first' : 'menu');

    const world = new GandhipuramWorld(scene, dataset);
    world.build();
    // Procedural outdoor Coimbatore sky/sun PMREM reflections (matches time of day!)
    world.updateEnvironment(renderer, saveSystem.data.timeOfDay);
    perf.applyToRenderer(renderer, scene, world.sunLight);
    if (isSoftwareGl) {
      renderer.shadowMap.enabled = false;
      if (world.sunLight) world.sunLight.castShadow = false;
    }

    // Player Auto-Rickshaw spawned on Cross Cut Road
    const auto = new AutoRickshaw();
    const physics = new VehiclePhysics();
    const spawn = world.getSpawnPose();
    physics.reset(spawn.x, spawn.y, spawn.z, spawn.heading);
    auto.mesh.position.set(physics.x, physics.y, physics.z);
    auto.mesh.rotation.y = physics.heading;
    auto.syncLightRig(physics.x, physics.y, physics.z, physics.heading);
    scene.add(auto.mesh);
    scene.add(auto.lightRig);

    let headlightsOn = world.applyTimeOfDay(saveSystem.data.timeOfDay, auto);
    renderer.toneMappingExposure = (TIME_MOODS[saveSystem.data.timeOfDay] || TIME_MOODS.golden).exposure ?? 1.12;

    // Traffic & Pedestrians on real Gandhipuram streets (15 vehicle archetypes · 2,000 itineraries!)
    const preset = perf.getPreset();
    const traffic = new TrafficManager(world.roadNetwork, world.terrain);
    traffic.setQuality(perf.quality);
    traffic.populate(preset.trafficCount, spawn.x, spawn.z);
    scene.add(traffic.group);

    // 7 multi-part Tamil Nadu roadside shop stalls with shopper browse anchors (aligned to core roads)
    const stalls = new RoadsideStallGenerator(world.materials, world.terrain, world.buildingLoader);
    const stallAnchors = stalls.populate(world.dataset.roads, 42);
    stalls.setNightMode((TIME_MOODS[saveSystem.data.timeOfDay] || TIME_MOODS.golden).nightFactor);
    scene.add(stalls.group);

    // 500-Variant South Indian Crowd (2,000 schedules · re-tinted GLBs + articulated silhouettes + stall browsing!)
    const pedestrians = new PedestrianManager(world.roadNetwork, world.terrain);
    pedestrians.setQuality(perf.quality);
    pedestrians.populate(preset.pedestrianCount);
    pedestrians.setActivityAnchors(stallAnchors, world.dataset.trafficNodes || []);
    scene.add(pedestrians.group);

    // Real GLB Props along structured core Gandhipuram corridors
    const assetProps = new AssetPropLoader(world.terrain, world.buildingLoader);
    scene.add(assetProps.group);
    assetProps.loadAndPopulate(world.dataset.roads, world.dataset.trafficNodes || [], world.keyLocations).catch(() => {});

    // Passenger Pickup / Drop-Off Markers + Yellow Chevron Route Ribbon
    const passengerMgr = new PassengerManager(world.terrain);
    scene.add(passengerMgr.group);

    const routeRenderer = new RoadRouteRenderer(world.terrain);
    scene.add(routeRenderer.group);

    // Real 3D WebGL Auto-Rickshaw Front Cockpit attached to camera
    const cockpit = new Cockpit3D(camera);

    let hud = null;
    let menu = null;
    let playing = false;
    let bumpFlashTimer = 0;
    let lastTime = performance.now();
    let elapsed = 0;
    let roadName = 'Cross Cut Road';
    let hudTimer = 0;
    let streetTimer = 0;

    const missionMgr = new MissionManager(
      world.keyLocations,
      world.roadNetwork,
      passengerMgr,
      saveSystem,
      (ev) => {
        if (ev.type === 'new_ride') {
          routeRenderer.showDestinationSign(ev.pickup.x, ev.pickup.z, ev.options);
        } else if (ev.type === 'pickup') {
          routeRenderer.clearDestinationSign();
          if (hud) hud.showToast(`${ev.passenger.name} boarded! Drop at ${ev.dropoff.name}`, '#facc15');
        } else if (ev.type === 'dropoff') {
          const bonusTxt = ev.fare.smoothBonus > 0 ? ' (+₹20 smooth tip!)' : '';
          if (hud) hud.showToast(`Fare earned: ₹${ev.fare.total}${bonusTxt}`, '#22c55e');
          if (menu) menu.updateStats(saveSystem.data.cash, saveSystem.data.tripsCompleted);
        }
      }
    );

    const trafficRules = new CoimbatoreTrafficRules();

    // Spawn the very first passenger right ahead down Cross Cut Road (easy realistic distance!)
    missionMgr.spawnNextRide(null, physics.x, physics.z, physics.heading);
    routeRenderer.showDestinationSign(
      missionMgr.pickup.x,
      missionMgr.pickup.z,
      missionMgr.destinationOptions
    );

    // Controller + Audio Horn
    const controller = new VehicleController();
    const syncBodyVisibility = () => {
      const inFirst = playing && cameraManager.mode === 'first';
      auto.mesh.visible = !inFirst;
      cockpit.setVisible(inFirst);
    };
    const toggleCamera = () => {
      const m = cameraManager.toggle();
      syncBodyVisibility();
      if (hud) hud.showToast(m === 'first' ? 'Auto Cockpit View' : 'Chase Camera View', '#facc15');
    };
    const toggleLights = () => {
      headlightsOn = !headlightsOn;
      auto.setHeadlights(headlightsOn);
      if (hud) hud.showToast(headlightsOn ? 'Headlights ON' : 'Headlights OFF', '#fde047');
    };
    const snapToNearestRoad = () => {
      const near = world.roadNetwork.findNearestRoad(physics.x, physics.z, 120);
      if (near) {
        const heading = Math.atan2(-near.dirX, -near.dirZ);
        physics.reset(near.px, world.terrain.sampleHeight(near.px, near.pz) + 0.08, near.pz, heading);
        if (hud) hud.showToast(`Snapped to ${near.name}`, '#60a5fa');
      }
    };
    const setPlaying = (active) => {
      playing = active;
      controller.enabled = active;
      document.body.dataset.state = active ? 'playing' : 'title';
      if (menu) menu.setVisible(!active);
      if (hud) hud.setVisible(active);
      // Default straight into iconic Mumbai-Auto cockpit view when driving!
      cameraManager.setMode(active ? 'first' : 'menu');
      syncBodyVisibility();
      if (active) {
        cameraManager.update(physics, 0.016, world.buildingLoader, elapsed);
        missionMgr._recomputeRoute(physics);
        if (missionMgr.consumeRouteChanged()) {
          routeRenderer.setRoute(missionMgr.routePoints);
        }
        if (hud) {
          const mState = missionMgr.getHudState(physics);
          hud.update({
            vehicle: physics,
            roadName,
            mission: mState,
            cash: saveSystem.data.cash,
            target: missionMgr.getActiveTarget()
          });
          cockpit.update({
            speedKmh: physics.getSpeedKmh(),
            steerAngle: physics.steerAngle,
            fare: mState.meterFare,
            carrying: mState.state === 'carrying',
            clockStr: mState.clockStr,
            elapsedSec: elapsed,
            bumped: false
          });
        }
        if (!contextLost) renderer.render(scene, camera);
      }
    };

    const origPlayHorn = controller.playHorn.bind(controller);
    controller.playHorn = () => {
      origPlayHorn();
      const yielded = traffic.honkAt(physics.x, physics.z);
      pedestrians.reactToHorn(physics.x, physics.z);
      if (yielded > 0 && hud) hud.showToast(`${yielded} vehicle${yielded > 1 ? 's' : ''} yielding!`, '#fde047');
    };
    controller.onCameraToggle = toggleCamera;
    controller.onHeadlightToggle = toggleLights;
    controller.onRespawn = snapToNearestRoad;
    controller.onPause = () => { if (playing) setPlaying(false); };

    // Release held keys on tab blur so controls never stick
    window.addEventListener('blur', () => {
      controller.input.throttle = false;
      controller.input.brake = false;
      controller.input.left = false;
      controller.input.right = false;
      controller.input.handbrake = false;
    });

    // UI overlays
    menu = new MainMenu(uiRoot, {
      quality: saveSystem.data.quality,
      timeOfDay: saveSystem.data.timeOfDay,
      cash: saveSystem.data.cash,
      tripsCompleted: saveSystem.data.tripsCompleted,
      onStart: () => setPlaying(true),
      onQualityChange: (q) => {
        saveSystem.setPreferences({ quality: q });
        perf.quality = q;
        perf.applyToRenderer(renderer, scene, world.sunLight);
        if (isSoftwareGl) {
          renderer.shadowMap.enabled = false;
          if (world.sunLight) world.sunLight.castShadow = false;
        }
        const p = perf.getPreset();
        traffic.setQuality(q);
        traffic.populate(p.trafficCount);
        pedestrians.setQuality(q);
      },
      onTimeChange: (tod) => {
        saveSystem.setPreferences({ timeOfDay: tod });
        headlightsOn = world.applyTimeOfDay(tod, auto);
        renderer.toneMappingExposure = (TIME_MOODS[tod] || TIME_MOODS.golden).exposure ?? 1.12;
        stalls.setNightMode((TIME_MOODS[tod] || TIME_MOODS.golden).nightFactor);
        world.updateEnvironment(renderer, tod);
        auto.setHeadlights(headlightsOn);
        if (!contextLost) renderer.render(scene, camera);
      }
    });

    hud = new GameHUD(uiRoot, world.dataset.roads, {
      keyLocations: world.keyLocations,
      onMenuClick: () => setPlaying(false),
      onCameraClick: toggleCamera,
      onLightClick: toggleLights,
      onMuteClick: () => {
        controller.muted = !controller.muted;
        return controller.muted;
      }
    });
    hud.bindTouchControls(controller);

    loader.classList.add('hidden');
    setTimeout(() => loader.remove(), 300);

    if (autostart) {
      setPlaying(true);
    } else {
      document.body.dataset.state = 'title';
      syncBodyVisibility();
    }

    window.addEventListener('resize', () => {
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight);
      if (!contextLost) renderer.render(scene, camera);
    });

    // Software-WebGL-safe frame pacing helper (prevents CPU starvation in headless Chromium)
    const afterDraw = (cb) => {
      const gl = renderer.getContext();
      const sync = gl && gl.fenceSync ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) : null;
      if (!sync) {
        window.setTimeout(cb, 80);
        return;
      }
      gl.flush();
      const poll = () => {
        const state = gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          window.setTimeout(poll, 5);
        } else {
          gl.deleteSync(sync);
          window.setTimeout(cb, 80);
        }
      };
      window.setTimeout(poll, 5);
    };

    // Main Game Loop
    const animate = (now) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      elapsed += dt;
      if (contextLost) {
        requestAnimationFrame(animate);
        return;
      }

      perf.tickFps(dt);
      if (bumpFlashTimer > 0) bumpFlashTimer -= dt;

      if (playing) {
        const prevSpeed = Math.abs(physics.speed);
        physics.step(dt, controller.input, world.terrain, world.buildingLoader, world.localBounds);

        // Building bump reaction
        if (physics.collided && prevSpeed > 2.2) {
          if (missionMgr.registerBump(1)) {
            cameraManager.firstPerson.triggerBump(0.26);
            bumpFlashTimer = 0.25;
          }
        }

        // True oriented-box traffic collision response + smooth side-graze sliding
        const bump = traffic.checkPlayerCollision(physics.x, physics.z, 0.85);
        if (bump.hit) {
          physics.x += bump.nx * bump.push;
          physics.z += bump.nz * bump.push;
          if (!bump.isSideGraze && prevSpeed > 2.2 && missionMgr.registerBump(1)) {
            cameraManager.firstPerson.triggerBump(0.32);
            bumpFlashTimer = 0.3;
          }
          physics.speed *= bump.isSideGraze ? 0.90 : 0.45;
        }

        auto.mesh.position.set(physics.x, physics.y, physics.z);
        auto.mesh.rotation.y = physics.heading;
        auto.syncLightRig(physics.x, physics.y, physics.z, physics.heading);
        auto.setBraking(controller.input.brake || controller.input.handbrake);
        auto.updateVisuals(physics.speed, physics.steerAngle, dt);
        controller.updateEngineAudio(Math.abs(physics.speed));

        missionMgr.update(dt, elapsed, physics, auto, controller);
        if (missionMgr.consumeRouteChanged()) {
          routeRenderer.setRoute(missionMgr.routePoints);
        }

        // Authentic Coimbatore Traffic Rules (red light e-Challan, city speed limit)
        const ruleCheck = trafficRules.evaluate(dt, elapsed, physics, roadName, world.signalController);
        if (ruleCheck.violation) {
          saveSystem.applyFine(ruleCheck.violation.fine);
          controller.playChime(false);
          if (hud) hud.showToast(ruleCheck.violation.msg, '#ef4444');
          if (menu) menu.updateStats(saveSystem.data.cash, saveSystem.data.tripsCompleted);
        } else if (ruleCheck.hint && hud) {
          hud.showToast(ruleCheck.hint, '#f59e0b');
        }
      } else {
        controller.updateEngineAudio(0);
      }

      // Live culling & world updates centered on player auto
      perf.cullChunks(world.chunks, physics.x, physics.z);
      world.followSunWithPlayer(physics.x, physics.z);
      world.update(elapsed);
      routeRenderer.update(dt, elapsed);

      const p = perf.getPreset();
      traffic.update(dt, physics.x, physics.z, p.trafficCullDist, world.signalController, elapsed);
      pedestrians.update(dt, physics.x, physics.z, perf.quality === 'low' ? 150 : perf.quality === 'high' ? 260 : 220);
      stalls.updateVisibility(physics.x, physics.z, perf.quality === 'low' ? 180 : 280);
      assetProps.updateVisibility(physics.x, physics.z, perf.quality === 'low' ? 160 : 240);

      cameraManager.update(physics, dt, world.buildingLoader, elapsed);

      streetTimer += dt;
      if (streetTimer > 0.35) {
        streetTimer = 0;
        const near = world.roadNetwork.findNearestRoad(physics.x, physics.z, 40);
        if (near && near.name) roadName = near.name;
      }

      hudTimer += dt;
      if (playing && hudTimer > 0.05) {
        hudTimer = 0;
        const mState = missionMgr.getHudState(physics);
        hud.update({
          vehicle: physics,
          roadName,
          mission: mState,
          cash: saveSystem.data.cash,
          target: missionMgr.getActiveTarget()
        });
        if (cameraManager.mode === 'first') {
          cockpit.update({
            speedKmh: physics.getSpeedKmh(),
            steerAngle: physics.steerAngle,
            fare: mState.meterFare,
            carrying: mState.state === 'carrying',
            clockStr: mState.clockStr,
            elapsedSec: elapsed,
            bumped: bumpFlashTimer > 0
          });
        }
      }

      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(() => animate(performance.now()));
      } else {
        requestAnimationFrame(animate);
      }
    };

    requestAnimationFrame(animate);
  } catch (err) {
    console.error(err);
    loader.querySelector('#load-msg').textContent = `Error: ${err.message}`;
    loader.querySelector('#load-msg').style.color = '#f87171';
  }
}

bootstrap();
