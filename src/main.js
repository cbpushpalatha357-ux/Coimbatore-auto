/**
 * main.js – Coimbatore Auto Simulator (Real-World Gandhipuram 3D Driving Game)
 * Connects cached real OpenStreetMap roads, buildings, landmarks, elevation, traffic,
 * pedestrians, auto-rickshaw physics, audio horn, cameras, and passenger missions.
 */

import * as THREE from 'three';
import { OSMImporter } from './geo/OSMImporter.js';
import { GandhipuramWorld } from './world/GandhipuramWorld.js';
import { AutoRickshaw } from './vehicle/AutoRickshaw.js';
import { VehiclePhysics } from './vehicle/VehiclePhysics.js';
import { VehicleController } from './vehicle/VehicleController.js';
import { CameraManager } from './camera/CameraManager.js';
import { TrafficManager } from './traffic/TrafficManager.js';
import { PedestrianManager } from './pedestrians/PedestrianManager.js';
import { AssetPropLoader } from './procedural/AssetPropLoader.js';
import { PassengerManager } from './missions/PassengerManager.js';
import { MissionManager } from './missions/MissionManager.js';
import { PerformanceManager } from './systems/PerformanceManager.js';
import { SaveSystem } from './systems/SaveSystem.js';
import { MainMenu } from './ui/MainMenu.js';
import { GameHUD } from './ui/GameHUD.js';

async function bootstrap() {
  const uiRoot = document.getElementById('ui-root');
  const canvas = document.getElementById('game-canvas');

  const loader = document.createElement('div');
  loader.className = 'loading-overlay';
  loader.innerHTML = `
    <div class="loading-title">Coimbatore Auto Simulator</div>
    <div class="loading-sub" id="load-msg">Loading real Gandhipuram streets &amp; buildings…</div>
  `;
  uiRoot.appendChild(loader);
  const setLoadMsg = (msg) => { loader.querySelector('#load-msg').textContent = msg; };

  try {
    const dataset = await OSMImporter.loadCachedDataset('/data/gandhipuram.json');
    setLoadMsg(`Reconstructing ${dataset.roads.length} real roads & ${dataset.buildings.length} buildings…`);

    const saveSystem = new SaveSystem();
    const perf = new PerformanceManager(saveSystem.data.quality);

    const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.shadowMap.type = THREE.BasicShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.02;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xc8daea);
    scene.fog = new THREE.Fog(0xd8cbb9, 290, 760);

    const camera = new THREE.PerspectiveCamera(64, window.innerWidth / window.innerHeight, 0.25, 1800);
    const cameraManager = new CameraManager(camera);
    cameraManager.setMode('menu');

    const world = new GandhipuramWorld(scene, dataset);
    world.build();
    perf.applyToRenderer(renderer, scene, world.sunLight);

    // Player Auto-Rickshaw spawned on Cross Cut Road
    const auto = new AutoRickshaw();
    const physics = new VehiclePhysics();
    const spawn = world.getSpawnPose();
    physics.reset(spawn.x, spawn.y, spawn.z, spawn.heading);
    auto.mesh.position.set(physics.x, physics.y, physics.z);
    auto.mesh.rotation.y = physics.heading;
    scene.add(auto.mesh);

    let headlightsOn = world.applyTimeOfDay(saveSystem.data.timeOfDay, auto);

    // Traffic & Pedestrians on real Gandhipuram streets (left-hand traffic!)
    const preset = perf.getPreset();
    const traffic = new TrafficManager(world.roadNetwork, world.terrain);
    traffic.populate(preset.trafficCount);
    scene.add(traffic.group);

    // 2,000 Hybrid Pedestrians (real Animated Men/Women GLBs close + InstancedMesh crowd mid-range!)
    const pedestrians = new PedestrianManager(world.roadNetwork, world.terrain);
    pedestrians.setQuality(perf.quality === 'low');
    pedestrians.populate(2000);
    scene.add(pedestrians.group);

    // Real GLB Props (City Pack, Urban Clutter, Outdoor Decorations, Stylized Nature MegaKit)
    const assetProps = new AssetPropLoader(world.terrain, world.buildingLoader);
    scene.add(assetProps.group);
    assetProps.loadAndPopulate(dataset.roads, dataset.trafficNodes || [], world.keyLocations).catch(() => {});

    // Passenger Pickup / Drop-Off Missions
    const passengerMgr = new PassengerManager(world.terrain);
    scene.add(passengerMgr.group);

    let hud = null;
    let menu = null;
    let playing = false;

    const missionMgr = new MissionManager(
      world.keyLocations,
      world.roadNetwork,
      passengerMgr,
      saveSystem,
      (ev) => {
        if (!hud) return;
        if (ev.type === 'pickup') {
          hud.showToast(`Passenger boarded! Drop at ${ev.dropoff.name}`, '#f59e0b');
        } else if (ev.type === 'dropoff') {
          const bonusTxt = ev.fare.speedBonus > 0 ? ` (+₹${ev.fare.speedBonus} quick bonus!)` : '';
          hud.showToast(`Fare earned: ₹${ev.fare.total}${bonusTxt}`, '#22c55e');
          if (menu) menu.updateStats(saveSystem.data.cash, saveSystem.data.tripsCompleted);
        }
      }
    );

    // Controller + Audio Horn
    const controller = new VehicleController();
    const toggleCamera = () => {
      const m = cameraManager.toggle();
      if (hud) hud.showToast(m === 'first' ? 'First-Person Cockpit View' : 'Third-Person Chase View', '#facc15');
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
      if (menu) menu.setVisible(!active);
      if (hud) hud.setVisible(active);
      cameraManager.setMode(active ? 'third' : 'menu');
    };

    const origPlayHorn = controller.playHorn.bind(controller);
    controller.playHorn = () => {
      origPlayHorn();
      const yielded = traffic.honkAt(physics.x, physics.z);
      if (yielded > 0 && hud) hud.showToast(`${yielded} vehicle${yielded > 1 ? 's' : ''} yielding!`, '#fde047');
    };
    controller.onCameraToggle = toggleCamera;
    controller.onHeadlightToggle = toggleLights;
    controller.onRespawn = snapToNearestRoad;
    controller.onPause = () => { if (playing) setPlaying(false); };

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
        const p = perf.getPreset();
        traffic.populate(p.trafficCount);
        pedestrians.setQuality(q === 'low');
      },
      onTimeChange: (tod) => {
        saveSystem.setPreferences({ timeOfDay: tod });
        headlightsOn = world.applyTimeOfDay(tod, auto);
        auto.setHeadlights(headlightsOn);
      }
    });

    hud = new GameHUD(uiRoot, dataset.roads, {
      onMenuClick: () => setPlaying(false),
      onCameraClick: toggleCamera,
      onLightClick: toggleLights,
      onMuteClick: () => {
        controller.muted = !controller.muted;
        return controller.muted;
      }
    });

    loader.classList.add('hidden');
    setTimeout(() => loader.remove(), 350);

    window.addEventListener('resize', () => {
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight);
    });

    // Main Game Loop
    let lastTime = performance.now();
    let elapsed = 0;
    let roadName = 'Cross Cut Road';
    let hudTimer = 0;
    let streetTimer = 0;

    const animate = (now) => {
      requestAnimationFrame(animate);
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      elapsed += dt;

      perf.tickFps(dt);

      if (playing) {
        physics.step(dt, controller.input, world.terrain, world.buildingLoader, world.localBounds);

        // Soft traffic bump response
        const bump = traffic.checkPlayerCollision(physics.x, physics.z, physics.radius);
        if (bump.hit) {
          physics.x += bump.nx * bump.push;
          physics.z += bump.nz * bump.push;
          physics.speed *= 0.4;
        }

        auto.mesh.position.set(physics.x, physics.y, physics.z);
        auto.mesh.rotation.y = physics.heading;
        auto.setBraking(controller.input.brake || controller.input.handbrake);
        auto.updateVisuals(physics.speed, physics.steerAngle, dt);
        controller.updateEngineAudio(Math.abs(physics.speed));

        missionMgr.update(dt, elapsed, physics, auto, controller);
      } else {
        controller.updateEngineAudio(0);
      }

      // Live culling & world updates centered on player auto
      perf.cullChunks(world.chunks, physics.x, physics.z);
      world.followSunWithPlayer(physics.x, physics.z);
      world.update(elapsed);

      const p = perf.getPreset();
      traffic.update(dt, physics.x, physics.z, p.trafficCullDist);
      pedestrians.update(dt, physics.x, physics.z, perf.quality === 'low' ? 140 : 210);
      assetProps.updateVisibility(physics.x, physics.z, perf.quality === 'low' ? 160 : 240);

      cameraManager.update(physics, dt, world.buildingLoader);

      streetTimer += dt;
      if (streetTimer > 0.35) {
        streetTimer = 0;
        const near = world.roadNetwork.findNearestRoad(physics.x, physics.z, 40);
        if (near && near.name) roadName = near.name;
      }

      hudTimer += dt;
      if (playing && hudTimer > 0.06) {
        hudTimer = 0;
        hud.update({
          vehicle: physics,
          roadName,
          mission: missionMgr.getHudState(physics),
          cash: saveSystem.data.cash,
          fps: perf.fps,
          target: missionMgr.getActiveTarget()
        });
      }

      renderer.render(scene, camera);
    };

    requestAnimationFrame(animate);
  } catch (err) {
    console.error(err);
    loader.querySelector('#load-msg').textContent = `Error: ${err.message}`;
    loader.querySelector('#load-msg').style.color = '#f87171';
  }
}

bootstrap();
