/**
 * GandhipuramWorld.js
 * Master world assembler with Procedural Physical Gradient Sky Dome + Golden Hour
 * warm directional lighting (matching the 12-prompt realism guide & reference photos!).
 */

import * as THREE from 'three';
import { MaterialGenerator } from '../procedural/MaterialGenerator.js';
import { TerrainBuilder } from './TerrainBuilder.js';
import { RoadNetworkLoader } from './RoadNetworkLoader.js';
import { RoadMeshGenerator } from '../procedural/RoadMeshGenerator.js';
import { BuildingFootprintLoader } from './BuildingFootprintLoader.js';
import { ShopGenerator } from '../procedural/ShopGenerator.js';
import { BuildingGenerator } from '../procedural/BuildingGenerator.js';
import { LandmarkLoader } from './LandmarkLoader.js';
import { TreeGenerator } from '../procedural/TreeGenerator.js';
import { StreetPropGenerator } from '../procedural/StreetPropGenerator.js';
import { buildCoreGandhipuramDataset } from './CoreMapFilter.js';
import { TrafficSignalController } from '../traffic/TrafficSignalController.js';
import { buildTrafficPoliceSquad } from '../traffic/TrafficPoliceAndRules.js';

export const TIME_MOODS = {
  golden: {
    label: 'Golden Hour',
    skyTop: 0x3b7ec8,
    skyHorizon: 0xffd59e,
    skyBottom: 0xa8825e,
    sunGlow: 0xffe8b0,
    fog: 0xe6cca8,
    sunColor: 0xffc67d,
    sunIntensity: 2.25,
    sunPos: [-480, 195, -320],
    hemiSky: 0xdceeff,
    hemiGround: 0x6e5640,
    hemiIntensity: 1.05,
    exposure: 1.12,
    nightFactor: 0.08
  },
  morning: {
    label: 'Morning',
    skyTop: 0x3f84d1,
    skyHorizon: 0xf4dec8,
    skyBottom: 0x827462,
    sunGlow: 0xfff3d1,
    fog: 0xd8e4ee,
    sunColor: 0xffeed0,
    sunIntensity: 1.95,
    sunPos: [520, 260, 240],
    hemiSky: 0xe0f0ff,
    hemiGround: 0x6e604f,
    hemiIntensity: 1.12,
    exposure: 1.08,
    nightFactor: 0.0
  },
  afternoon: {
    label: 'Afternoon',
    skyTop: 0x2a76cf,
    skyHorizon: 0xc2def7,
    skyBottom: 0x7a6c58,
    sunGlow: 0xfff7dc,
    fog: 0xc8deee,
    sunColor: 0xfff9eb,
    sunIntensity: 2.15,
    sunPos: [-220, 560, -180],
    hemiSky: 0xe8f4ff,
    hemiGround: 0x786852,
    hemiIntensity: 1.18,
    exposure: 1.02,
    nightFactor: 0.0
  },
  evening: {
    label: 'Evening',
    skyTop: 0x28356b,
    skyHorizon: 0xe87b48,
    skyBottom: 0x3d2a2a,
    sunGlow: 0xffaa5a,
    fog: 0x9b6456,
    sunColor: 0xff9248,
    sunIntensity: 1.55,
    sunPos: [-640, 105, 160],
    hemiSky: 0xffcfaa,
    hemiGround: 0x3b2c32,
    hemiIntensity: 0.85,
    exposure: 1.16,
    nightFactor: 0.65
  },
  night: {
    label: 'Night',
    skyTop: 0x0d1b38,
    skyHorizon: 0x273f66,
    skyBottom: 0x10182b,
    sunGlow: 0x82a3cf,
    fog: 0x1d2d4a,
    sunColor: 0xa4c6f5,
    sunIntensity: 0.92,
    sunPos: [200, 420, -240],
    hemiSky: 0x526b91,
    hemiGround: 0x242c3c,
    hemiIntensity: 0.92,
    exposure: 1.24,
    nightFactor: 1.0
  }
};

function createSkyDome() {
  // Radius 1100 stays safely inside camera.far (1800) so the far plane NEVER clips a white circle!
  const geo = new THREE.SphereGeometry(1100, 20, 14);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      uTopColor: { value: new THREE.Color(0x4b89c8) },
      uHorizonColor: { value: new THREE.Color(0xe6dccb) },
      uBottomColor: { value: new THREE.Color(0x9b8d79) },
      uSunColor: { value: new THREE.Color(0xffe6b0) },
      uSunDir: { value: new THREE.Vector3(-0.75, 0.28, -0.5).normalize() }
    },
    vertexShader: `
      varying vec3 vWorldDir;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldDir = normalize(position);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 uTopColor;
      uniform vec3 uHorizonColor;
      uniform vec3 uBottomColor;
      uniform vec3 uSunColor;
      uniform vec3 uSunDir;
      varying vec3 vWorldDir;
      void main() {
        float h = vWorldDir.y;
        vec3 col = h >= 0.0
          ? mix(uHorizonColor, uTopColor, pow(clamp(h, 0.0, 1.0), 0.56))
          : mix(uHorizonColor, uBottomColor, clamp(-h * 3.5, 0.0, 1.0));
        float sunAmt = max(dot(normalize(vWorldDir), uSunDir), 0.0);
        col += uSunColor * pow(sunAmt, 14.0) * 0.26;
        col += uSunColor * pow(sunAmt, 160.0) * 0.65;
        gl_FragColor = vec4(col, 1.0);
      }
    `
  });
  return new THREE.Mesh(geo, mat);
}

export class GandhipuramWorld {
  constructor(scene, dataset) {
    this.scene = scene;
    this.rawDataset = dataset;
    this.dataset = buildCoreGandhipuramDataset(dataset);
    this.localBounds = this.dataset.meta.boundary.localBounds;

    this.materials = new MaterialGenerator();
    this.terrain = new TerrainBuilder(this.dataset.elevation, this.localBounds);
    this.roadNetwork = new RoadNetworkLoader(this.dataset.roads);
    this.buildingLoader = new BuildingFootprintLoader(this.dataset.buildings, 220);

    this.chunks = [];
    this.keyLocations = [];
    this.streetProps = null;
    this.shopGen = null;
    this.policeSquad = null;
    this.signalController = new TrafficSignalController(this.dataset.trafficNodes || []);
    this.sunLight = null;
    this.hemiLight = null;
    this.skyDome = null;
    this.envTexture = null;
    this._envMood = null;
    this.currentMood = 'golden';
  }

  build() {
    // 1. Procedural Physical Gradient Sky Dome
    this.skyDome = createSkyDome();
    this.scene.add(this.skyDome);

    // 2. Lighting rig (low warm sun + balanced sky bounce fill!)
    this.hemiLight = new THREE.HemisphereLight(0xffe6c4, 0x564332, 0.92);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xffb970, 2.2);
    this.sunLight.position.set(-520, 175, -340);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(1024, 1024);
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.camera.near = 40;
    this.sunLight.shadow.camera.far = 1400;
    const d = 115;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    // 3. Real elevation terrain
    this.scene.add(this.terrain.buildTerrainMesh(this.materials));

    // 4. Real road network, black-and-white curbs, paver footpaths, flyovers, parks, parking
    const roadGen = new RoadMeshGenerator(this.terrain, this.materials);
    this.scene.add(
      roadGen.buildRoadGroup(
        this.dataset.roads,
        this.dataset.paths,
        this.dataset.parks,
        this.dataset.parking
      )
    );

    // 5. Real building footprints -> distinct Tamil Nadu architecture + Tamil/English shops & AC units
    this.shopGen = new ShopGenerator(this.materials, this.terrain);
    const bGen = new BuildingGenerator(this.materials, this.terrain, this.shopGen);
    const chunkDefs = this.buildingLoader.groupIntoChunks();
    const { root: bRoot, chunks } = bGen.buildCityChunks(chunkDefs, this.dataset.shops);
    this.chunks = chunks;
    this.scene.add(bRoot);

    // 6. Recognizable Gandhipuram landmarks
    const landmarkLoader = new LandmarkLoader(this.materials, this.terrain);
    this.scene.add(landmarkLoader.buildLandmarks(this.dataset));
    this.keyLocations = landmarkLoader.keyLocations;

    // 7. Urban vegetation (Neem/Rain trees + Coconut palms cleanly behind sidewalks)
    const treeGen = new TreeGenerator(this.terrain, this.buildingLoader);
    this.scene.add(treeGen.buildVegetation(this.dataset.roads, this.dataset.trees || [], 260));

    // 8. Street infrastructure (real signals + halos, zebra crossings, bus shelters, streetlights + pools, puddles)
    this.streetProps = new StreetPropGenerator(this.materials, this.terrain);
    this.scene.add(this.streetProps.buildStreetProps(this.dataset.roads, this.dataset.trafficNodes || [], 180));

    // 9. Standing Tamil Nadu Traffic Police at major signalized intersections
    this.policeSquad = buildTrafficPoliceSquad(this.terrain, this.dataset.trafficNodes || [], 8);
    this.scene.add(this.policeSquad.group);

    this.applyTimeOfDay(this.currentMood);
  }

  applyTimeOfDay(moodKey, autoMesh = null) {
    const mood = TIME_MOODS[moodKey] || TIME_MOODS.golden;
    this.currentMood = moodKey;
    this.scene.background = new THREE.Color(mood.skyHorizon);
    if (this.scene.fog) this.scene.fog.color.setHex(mood.fog);

    if (this.skyDome) {
      const u = this.skyDome.material.uniforms;
      u.uTopColor.value.setHex(mood.skyTop);
      u.uHorizonColor.value.setHex(mood.skyHorizon);
      u.uBottomColor.value.setHex(mood.skyBottom);
      u.uSunColor.value.setHex(mood.sunGlow);
      u.uSunDir.value.set(...mood.sunPos).normalize();
    }

    this.sunLight.color.setHex(mood.sunColor);
    this.sunLight.intensity = mood.sunIntensity;
    this.sunLight.position.set(...mood.sunPos);
    this.hemiLight.color.setHex(mood.hemiSky);
    this.hemiLight.groundColor.setHex(mood.hemiGround);
    this.hemiLight.intensity = mood.hemiIntensity;

    this.materials.setNightMode(mood.nightFactor);
    if (this.shopGen) this.shopGen.setNightMode(mood.nightFactor);
    if (this.streetProps) this.streetProps.setNightMode(mood.nightFactor);
    if (this.policeSquad) this.policeSquad.setNightMode(mood.nightFactor);
    const headlightsAutoOn = mood.nightFactor >= 0.55;
    if (autoMesh) autoMesh.setHeadlights(headlightsAutoOn);
    return headlightsAutoOn;
  }

  /**
   * Builds a lightweight procedural outdoor sky/sun/asphalt PMREM environment map
   * matching the active time-of-day mood (replaces indoor RoomEnvironment so
   * windows, car paint, handlebars, and wet asphalt reflect the real Coimbatore sky).
   */
  updateEnvironment(renderer, moodKey = this.currentMood, force = false) {
    if (!force && this._envMood === moodKey && this.envTexture) return;
    this._envMood = moodKey;
    const mood = TIME_MOODS[moodKey] || TIME_MOODS.golden;
    const envScene = new THREE.Scene();

    const sky = createSkyDome();
    sky.scale.setScalar(0.06); // keep comfortably inside PMREM camera frustum
    const u = sky.material.uniforms;
    u.uTopColor.value.setHex(mood.skyTop);
    u.uHorizonColor.value.setHex(mood.skyHorizon);
    u.uBottomColor.value.setHex(mood.skyBottom);
    u.uSunColor.value.setHex(mood.sunGlow);
    u.uSunDir.value.set(...mood.sunPos).normalize();
    envScene.add(sky);

    // Subtle ground bounce disc approximating dark asphalt + warm street fill
    const groundGeo = new THREE.CircleGeometry(55, 24);
    groundGeo.rotateX(-Math.PI / 2);
    const groundMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(mood.hemiGround).lerp(new THREE.Color(0x282c32), 0.55)
    });
    const groundDisc = new THREE.Mesh(groundGeo, groundMat);
    groundDisc.position.y = -4;
    envScene.add(groundDisc);

    // Bright soft sun lobe card so clearcoat, windshields & puddles get crisp golden specular glints
    const sunDir = new THREE.Vector3(...mood.sunPos).normalize();
    const sunCard = new THREE.Mesh(
      new THREE.CircleGeometry(mood.nightFactor > 0.7 ? 3.5 : 8, 16),
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(mood.sunGlow).multiplyScalar(mood.nightFactor > 0.7 ? 0.65 : 2.2)
      })
    );
    sunCard.position.copy(sunDir).multiplyScalar(45);
    sunCard.lookAt(0, 0, 0);
    envScene.add(sunCard);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const nextEnv = pmrem.fromScene(envScene, 0.035).texture;
    pmrem.dispose();

    // Free temporary envScene geometries & materials
    sky.geometry.dispose();
    sky.material.dispose();
    groundGeo.dispose();
    groundMat.dispose();
    sunCard.geometry.dispose();
    sunCard.material.dispose();

    if (this.envTexture) this.envTexture.dispose();
    this.envTexture = nextEnv;
    this.scene.environment = nextEnv;
  }

  followSunWithPlayer(px, pz) {
    const mood = TIME_MOODS[this.currentMood] || TIME_MOODS.golden;
    this.sunLight.position.set(px + mood.sunPos[0] * 0.25, mood.sunPos[1] * 0.38, pz + mood.sunPos[2] * 0.25);
    this.sunLight.target.position.set(px, 0, pz);
    if (this.skyDome) this.skyDome.position.set(px, 0, pz);
  }

  getSpawnPose() {
    // Pick the LONGEST Cross Cut Road segment (way/761671785: the main commercial corridor!),
    // NOT the short western tail stub (way/27041813) nearly 1 km from Town Bus Stand.
    const ccSegments = this.dataset.roads
      .filter((r) => /cross\s*cut/i.test(r.name) && r.points.length >= 2)
      .sort((a, b) => b.points.length - a.points.length);
    const cc = ccSegments[0];
    if (cc) {
      const idx = Math.min(cc.points.length - 2, Math.floor(cc.points.length * 0.16));
      const a = cc.points[idx];
      const b = cc.points[idx + 1];
      const dx = b[0] - a[0];
      const dz = b[1] - a[1];
      const len = Math.hypot(dx, dz) || 1;
      const dirX = dx / len;
      const dirZ = dz / len;
      // Indian left-hand lane offset: left = (dirZ, -dirX)
      const laneOff = 2.0;
      const heading = Math.atan2(-dirX, -dirZ);
      const sx = a[0] + dirZ * laneOff;
      const sz = a[1] - dirX * laneOff;
      return { x: sx, y: this.terrain.sampleHeight(sx, sz) + 0.08, z: sz, heading };
    }
    return { x: 0, y: 0.2, z: 0, heading: 0 };
  }

  update(elapsedSec) {
    if (this.streetProps) this.streetProps.update(elapsedSec, this.signalController);
    if (this.policeSquad) this.policeSquad.update(elapsedSec, this.signalController);
  }
}
