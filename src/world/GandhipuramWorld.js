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

export const TIME_MOODS = {
  golden: {
    label: 'Golden Hour',
    skyTop: 0x3b6ea5,
    skyHorizon: 0xf4c28f,
    skyBottom: 0x8b6a4e,
    sunGlow: 0xffe4a8,
    fog: 0xdfbfa0,
    sunColor: 0xffb970,
    sunIntensity: 2.2,
    sunPos: [-520, 175, -340], // low 18° sun casting long warm shadows across Cross Cut Rd!
    hemiSky: 0xffe6c4,
    hemiGround: 0x564332,
    hemiIntensity: 0.92,
    nightFactor: 0.15
  },
  morning: {
    label: 'Morning',
    skyTop: 0x4b89c8,
    skyHorizon: 0xd8eaf6,
    skyBottom: 0x7c6f5e,
    sunGlow: 0xfff7dc,
    fog: 0xc9dfef,
    sunColor: 0xfff5dc,
    sunIntensity: 1.75,
    sunPos: [420, 440, 280],
    hemiSky: 0xdbeafe,
    hemiGround: 0x6b5c49,
    hemiIntensity: 1.0,
    nightFactor: 0.0
  },
  afternoon: {
    label: 'Afternoon',
    skyTop: 0x3878be,
    skyHorizon: 0xcce0f0,
    skyBottom: 0x7a6b58,
    sunGlow: 0xfff0c4,
    fog: 0xc6d8e6,
    sunColor: 0xfff0c8,
    sunIntensity: 1.9,
    sunPos: [-340, 490, -240],
    hemiSky: 0xe0f2fe,
    hemiGround: 0x705e49,
    hemiIntensity: 0.95,
    nightFactor: 0.0
  },
  evening: {
    label: 'Evening',
    skyTop: 0x24345c,
    skyHorizon: 0xdf8252,
    skyBottom: 0x3b2c2a,
    sunGlow: 0xffae66,
    fog: 0xb67252,
    sunColor: 0xff9b54,
    sunIntensity: 1.45,
    sunPos: [-620, 120, 140],
    hemiSky: 0xfed7aa,
    hemiGround: 0x3b2f2f,
    hemiIntensity: 0.72,
    nightFactor: 0.65
  },
  night: {
    label: 'Night',
    skyTop: 0x060b16,
    skyHorizon: 0x162238,
    skyBottom: 0x0a0e18,
    sunGlow: 0x334155,
    fog: 0x0f172a,
    sunColor: 0x7ea6d9,
    sunIntensity: 0.45,
    sunPos: [200, 420, -240],
    hemiSky: 0x334155,
    hemiGround: 0x0f172a,
    hemiIntensity: 0.48,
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
    this.dataset = dataset;
    this.localBounds = dataset.meta.boundary.localBounds;

    this.materials = new MaterialGenerator();
    this.terrain = new TerrainBuilder(dataset.elevation, this.localBounds);
    this.roadNetwork = new RoadNetworkLoader(dataset.roads);
    this.buildingLoader = new BuildingFootprintLoader(dataset.buildings, 220);

    this.chunks = [];
    this.keyLocations = [];
    this.streetProps = null;
    this.sunLight = null;
    this.hemiLight = null;
    this.skyDome = null;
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
    const shopGen = new ShopGenerator(this.materials, this.terrain);
    const bGen = new BuildingGenerator(this.materials, this.terrain, shopGen);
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
    this.scene.add(treeGen.buildVegetation(this.dataset.roads, this.dataset.trees || [], 185));

    // 8. Street infrastructure (13 real signals, zebra crossings, 18 bus shelters, overhead cables, manholes)
    this.streetProps = new StreetPropGenerator(this.materials, this.terrain);
    this.scene.add(this.streetProps.buildStreetProps(this.dataset.roads, this.dataset.trafficNodes || [], 150));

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
    if (this.streetProps) this.streetProps.setNightMode(mood.nightFactor);
    const headlightsAutoOn = mood.nightFactor >= 0.55;
    if (autoMesh && headlightsAutoOn) autoMesh.setHeadlights(true);
    return headlightsAutoOn;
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
    if (this.streetProps) this.streetProps.update(elapsedSec);
  }
}
