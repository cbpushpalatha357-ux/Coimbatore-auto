Coimbatore Auto Simulator – Real-World Gandhipuram Map
You want something much more ambitious than a procedurally generated Indian city.

You want Gandhipuram, Coimbatore recreated as a real-world 3D location, where the streets, road intersections, bus stands, buildings, commercial areas and surrounding environment resemble the actual place on Earth.

The correct approach is to combine:
1. Real-world geographic data.
2. Actual road and building footprints.
3. Procedurally generated 3D architecture.
4. Real-world scale and coordinates.
5. Detailed Indian street environments.
6. Three.js driving gameplay.

1. Real-world Gandhipuram reference
The map should be based on the actual Gandhipuram locality, not an imaginary city.

The central reference coordinates are approximately:
Gandhipuram, Coimbatore
11.01827° N
76.96777° E
Approximate locality centre · Tamil Nadu, India
- Country: India
- State: Tamil Nadu
- City: Coimbatore
- Approximate elevation: 410–420 metres
- Locality area reported: approximately 5 km².

https://www.openstreetmap.org/?utm_source=chatgpt.com#map=17/11.016141/76.968133
https://www.google.com/maps/place/Gandhipuram,+Tamil+Nadu+641012/@11.0169636,76.9664686,16.85z/data=!4m6!3m5!1s0x3ba85855910aed83:0x80875de5cd370a9d!8m2!3d11.0175845!4d76.9674075!16s%2Fm%2F07kb6dd?entry=ttu&g_ep=EgoyMDI2MTIxNi4wIKXMDSoASAFQAw%3D%3D

Important roads and landmarks
- Cross Cut Road – commercial shopping corridor.
- 100 Feet Road – major connecting road.
- Dr. Nanjappa Road – important arterial road.
- Gandhipuram Central Bus Stand.
- Gandhipuram Town Bus Stand.
- Power House area.
- Rajaji Statue area.
- Surrounding residential streets.
These are documented local features, not invented game locations. 
Wikipedia+2

2. How Antigravity should build the real-world map
Use this architecture:
Real Gandhipuram geographic data

OpenStreetMap roads, building footprints, paths and landmarks

Geographic map importer

Coordinates, projection, boundaries and road topology

Procedural 3D reconstruction

Building geometry, shopfronts, materials, roads and street props

Playable Gandhipuram

Three.js + auto-rickshaw + traffic + passengers

The Cross Cut Road one-way arrangements and other local road restrictions should also be checked against the Coimbatore District Gazette before implementing traffic directions.

https://www.openstreetmap.org/?utm_source=chatgpt.com#map=17/11.015741/76.967425 
https://overpass-turbo.eu/?utm_source=chatgpt.com
https://wiki.openstreetmap.org/wiki/Overpass_API?utm_source=chatgpt.com
https://www.openstreetmap.org/copyright?utm_source=chatgpt.com

Important technical distinction: OpenStreetMap provides geographic features, not finished photorealistic 3D buildings. Antigravity must convert actual building footprints into detailed 3D buildings and reconstruct missing architectural details using procedural modelling.

For a genuine Earth-like result, real road geometry and building footprints should be the foundation. AI-generated details should enhance those real locations, not replace them with random city layouts.

# PROJECT: COIMBATORE AUTO SIMULATOR
# REAL-WORLD 3D GANDHIPURAM RECONSTRUCTION

Act as a senior geospatial engineer, professional 3D environment artist, architectural modeller, Three.js graphics engineer and open-world driving simulator developer.

Your task is to recreate the REAL Gandhipuram neighbourhood in Coimbatore, Tamil Nadu, India, as an explorable, realistic 3D driving game environment.

This is NOT a fictional Indian city.

This is NOT a random procedural box city.

This is NOT a collection of generic buildings.

The environment must be geographically based on the actual Gandhipuram area on Earth.

REFERENCE GAME:
https://mumbai-auto.vercel.app/

PROJECT:
Coimbatore Auto Simulator.

ENGINE:
Three.js + Vite + JavaScript.

PLAYER VEHICLE:
Indian yellow-and-black auto-rickshaw.

CAMERAS:
Third-person and first-person.

PLATFORM:
PC browsers first.

IMPORTANT:
I WILL NOT PROVIDE ANY 3D MODELS.

DO NOT ASK ME TO DOWNLOAD GLB, GLTF, FBX, OBJ OR BLEND FILES.

Automatically create the environment using real-world geographic data and procedural 3D modelling.

==================================================
PHASE 1 – REAL-WORLD GEOGRAPHIC RESEARCH
==================================================

Location:

Gandhipuram, Coimbatore, Tamil Nadu, India.

Approximate central coordinates:

Latitude: 11.01827
Longitude: 76.96777

Research and import the actual geographic information of Gandhipuram.

Use:

1. OpenStreetMap.
2. Overpass API.
3. OpenStreetMap building footprints.
4. OpenStreetMap road networks.
5. OpenStreetMap points of interest.
6. Available elevation information.
7. Real-world street photographs as architectural references.

Do not use randomly generated coordinates for important landmarks.

FIRST TASK:

Identify the actual geographic boundary of Gandhipuram.

Prefer a verified OpenStreetMap locality boundary or relation if available.

If a complete boundary is unavailable, create a configurable provisional boundary based on a geographic search around Gandhipuram's centre. Do not falsely describe a guessed rectangle as an official boundary.

Include the important surrounding streets needed to make the road network connect naturally.

Keep the entire initial project focused on Gandhipuram.

Do not expand into the entire Coimbatore city.

==================================================
PHASE 2 – ACTUAL ROAD NETWORK RECONSTRUCTION
==================================================

Import the actual road network from OpenStreetMap.

Important road references:

- Cross Cut Road.
- 100 Feet Road.
- Dr. Nanjappa Road.
- Bharathiar Road.
- Sathy Road.
- Local streets around Gandhipuram.
- Streets around the Power House area.
- Roads around Gandhipuram bus stands.

Reconstruct their real geographic positions, directions, junctions and connections.

Do not draw a random grid.

Preserve actual road topology.

Implement:

- Real road centre lines.
- Correct road intersections.
- Road widths based on available tags and road classifications.
- Road curves.
- One-way restrictions.
- Road direction.
- Sidewalks where mapped.
- Footpaths.
- Junction geometry.
- Pedestrian crossings.
- Roadside parking.
- Bus entry and exit areas.
- Flyover structures where supported by actual geographic data.

Convert road centre lines into proper 3D road meshes.

Create smooth road intersections without gaps.

Respect real Indian left-hand traffic.

IMPORTANT:

Inspect official local traffic restrictions and mapped one-way information.

Do not assign every street the same direction.

==================================================
PHASE 3 – REAL BUILDING FOOTPRINT IMPORT
==================================================

Import actual building footprints from OpenStreetMap.

Every building must use its real mapped geographic position and approximate footprint.

Preserve:
- Building shape.
- Building width.
- Building depth.
- Building rotation.
- Building position.
- Distance between neighbouring buildings.
- Roadside alignment.
- Plot arrangement.

Use available attributes such as:

- building
- building:levels
- height
- building:use
- name
- shop
- amenity
- addr:street

When building height is missing, estimate it using building type and available nearby references.

Mark estimated values separately from measured or mapped values.

Do not generate buildings randomly over existing building footprints.

Do not place buildings on roads.

Do not merge separate mapped buildings into giant rectangular blocks.

==================================================
PHASE 4 – REALISTIC 3D ARCHITECTURE
==================================================

Convert the imported building footprints into detailed 3D architecture.

Generate buildings automatically using Three.js geometry.

Building categories:

A. COMMERCIAL BUILDINGS

- Textile stores.
- Clothing stores.
- Jewellery stores.
- Restaurants.
- Bakeries.
- Tea shops.
- Grocery stores.
- Supermarkets.
- Medical shops.
- Mobile stores.
- Electronics stores.
- Commercial offices.
- Shopping complexes.

B. RESIDENTIAL BUILDINGS

- Independent houses.
- Small apartments.
- Multi-storey residential buildings.
- Compound walls.
- Residential gates.
- Balconies.
- Terraces.

C. MIXED-USE BUILDINGS

- Ground-floor shops.
- Residential upper floors.
- Commercial offices above shops.
- Mixed residential and retail structures.

Each building must have:

- Proper structural geometry.
- Realistic exterior walls.
- Separate windows.
- Window frames.
- Doors.
- Glass surfaces.
- Balcony railings.
- Sunshades.
- Roof structures.
- Parapet walls.
- Water tanks where appropriate.
- Pipes.
- Air-conditioning units.
- Electrical meters.
- Exterior lighting.
- Signboards.

Use different architectural styles based on actual location references.

Do not create identical buildings.

Do not create buildings using only BoxGeometry.

Use modular architectural geometry with multiple meshes and realistic materials.

==================================================
PHASE 5 – REALISTIC GANDHIPURAM COMMERCIAL STREETS
==================================================

Give special attention to Cross Cut Road and the commercial areas.

Create detailed storefronts.

Include:

- Tamil shop signboards.
- English shop signboards.
- Metal rolling shutters.
- Glass entrances.
- Shop display windows.
- Clothing displays.
- Shop interiors.
- Shelves.
- Counters.
- Advertisement boards.
- Exterior lighting.
- Shop canopies.
- Air-conditioning equipment.
- Commercial building balconies.

Use Tamil Nadu commercial architecture.

Use realistic Tamil Unicode text for generated signs.

Do not use random fake text everywhere.

Use actual mapped business names when available and permitted, otherwise use clearly fictional generic shop names.

Avoid inventing real business addresses.

==================================================
PHASE 6 – REAL GANDHIPURAM LANDMARKS
==================================================

Reconstruct the major recognizable landmarks.

Priority:

1. Gandhipuram Central Bus Stand.
2. Gandhipuram Town Bus Stand.
3. Gandhipuram Power House area.
4. Rajaji Statue area.
5. Gandhipuram commercial shopping streets.
6. Cross Cut Road junctions.
7. Dr. Nanjappa Road surroundings.
8. Residential streets around the commercial centre.

Use actual geographic coordinates and available building footprints.

Create detailed bus terminal architecture:

- Bus platforms.
- Bus bays.
- Passenger waiting areas.
- Bus shelters.
- Terminal entrances.
- Passenger circulation paths.
- Parking.
- Information boards.
- Bus stops.

Make the bus stand recognizable from the driving camera.

Do not invent a giant futuristic bus terminal.

==================================================
PHASE 7 – PROCEDURAL ROAD AND STREET DETAILS
==================================================

Create detailed road infrastructure.

Generate:

- Asphalt surfaces.
- Road surface variation.
- Lane markings.
- Stop lines.
- Zebra crossings.
- Turning arrows.
- Roadside curbs.
- Footpath tiles.
- Drainage channels.
- Manhole covers.
- Speed breakers.
- Traffic signals.
- Streetlights.
- Electrical poles.
- Overhead cables.
- Road signs.
- Pedestrian barriers.
- Bus shelters.
- Parking markings.

Road materials must have realistic roughness, colour variation and subtle surface wear.

Avoid perfectly clean, flat, single-colour roads.

==================================================
PHASE 8 – REALISTIC STREET ENVIRONMENT
==================================================

Create an occupied Indian urban environment.

Generate:

- Coconut trees.
- Neem trees.
- Rain trees.
- Roadside plants.
- Small gardens.
- Garbage bins.
- Street vendors.
- Tea stalls.
- Roadside benches.
- Advertisement structures.
- Electricity transformers.
- Streetlight poles.
- Compound walls.
- Gates.
- Parking spaces.
- Two-wheeler parking.
- Pedestrian paths.

Use appropriate placement based on actual available space.

Do not randomly scatter environmental props.

==================================================
PHASE 9 – REALISTIC TRAFFIC AND PEOPLE
==================================================

Create procedurally generated vehicles.

Vehicle types:

- Indian auto-rickshaws.
- City buses.
- Hatchback cars.
- Sedans.
- Motorcycles.
- Scooters.
- Delivery vehicles.

Every vehicle must have recognisable 3D geometry.

Create human characters using procedural meshes and articulated body parts.

Character types:

- Men.
- Women.
- Students.
- Office workers.
- Shopkeepers.
- Bus passengers.
- Auto drivers.
- Street vendors.

Implement animations:

- Walking.
- Waiting.
- Standing.
- Talking.
- Crossing roads.
- Boarding buses.
- Boarding autos.

Use Indian city behaviour and left-hand traffic.

Keep NPC counts configurable.

==================================================
PHASE 10 – REALISTIC EARTH-WORLD COORDINATE SYSTEM
==================================================

Implement a geographic coordinate conversion system.

Use:

- Latitude.
- Longitude.
- Local metric coordinates.
- Correct geographic scale.

Use a suitable local projected coordinate reference system, such as UTM Zone 43N, or an accurate local tangent-plane projection.

The game-world unit must represent one metre.

Do not use arbitrary building positions.

Do not scale roads and buildings independently.

Preserve the relative distances between geographic objects.

Use a common geographic origin for all imported features.

Support configurable world origin and map boundaries.

Keep Three.js floating-point precision in mind by using local coordinates relative to the map origin.

==================================================
PHASE 11 – ELEVATION AND TERRAIN
==================================================

Reconstruct the local terrain.

Use available elevation data if accessible.

The environment should reflect the approximate real elevation of Gandhipuram.

Do not create mountains or dramatic hills.

Keep terrain changes subtle and geographically grounded.

Roads must follow terrain without floating or sinking.

Use realistic ground and road transitions.

==================================================
PHASE 12 – TEXTURES AND MATERIALS
==================================================

Generate procedural materials automatically.

Create:

- Asphalt.
- Concrete.
- Painted walls.
- Brick.
- Glass.
- Metal shutters.
- Roofing.
- Sidewalk tiles.
- Dirt.
- Road wear.
- Vegetation.
- Painted road markings.

Use CanvasTexture, DataTexture and procedural shaders where appropriate.

Use UV mapping correctly.

Avoid plain colour-only materials.

Create natural texture variation.

==================================================
PHASE 13 – LIGHTING AND ATMOSPHERE
==================================================

Create a believable Indian city environment.

Implement:

- Natural daylight.
- Afternoon sunlight.
- Ambient illumination.
- Realistic shadowing.
- Contact shading.
- Warm evening lighting.
- Night lighting.
- Streetlights.
- Vehicle headlights.
- Atmospheric sky.

The city should look like an actual occupied place, not a computer-generated test scene.

Avoid excessive brightness.

==================================================
PHASE 14 – GAMEPLAY INTEGRATION
==================================================

Preserve the existing Coimbatore Auto Simulator gameplay.

Player vehicle:

Yellow-and-black Indian auto-rickshaw.

Camera:
- Third-person.
- First-person.
- C to switch cameras.

Driving:
- W to accelerate.
- S to brake/reverse.
- A and D to steer.
- Space for handbrake.
- H for horn.

Mission system:

- Passenger pickup.
- Passenger boarding.
- Destination navigation.
- Passenger drop-off.
- Fare calculation.
- Money rewards.

All initial missions must take place within the Gandhipuram map boundary.

==================================================
PHASE 15 – GEOGRAPHIC DATA IMPORT PIPELINE
==================================================

Create an automated data import pipeline.

Create scripts that:

1. Retrieve the Gandhipuram geographic boundary.
2. Retrieve road data.
3. Retrieve building footprints.
4. Retrieve mapped shops and landmarks.
5. Retrieve relevant paths and public infrastructure.
6. Convert geographic coordinates into local metric coordinates.
7. Validate the geographic data.
8. Save the processed data locally.
9. Generate the 3D environment from the saved data.

Prefer importing geographic data during development or through a dedicated build script.

Do not send hundreds of Overpass requests from the browser every time the game starts.

Cache the imported data.

If the external service is unavailable, use the previously saved geographic dataset.

Respect OpenStreetMap attribution and licence requirements.

Do not scrape Google Maps or Google Earth imagery or proprietary 3D models.

==================================================
PHASE 16 – VISUAL VALIDATION
==================================================

Do not declare the environment complete based on generated geometry alone.

Capture actual screenshots of the running game.

Inspect:

1. Gandhipuram main commercial road.
2. Cross Cut Road.
3. 100 Feet Road.
4. Dr. Nanjappa Road.
5. Central Bus Stand.
6. Town Bus Stand.
7. Power House surroundings.
8. Residential streets.
9. Road intersections.
10. Auto-rickshaw driving view.

Compare the map layout with actual geographic references.

Check:

- Correct road positions.
- Correct intersections.
- Correct building footprints.
- Building proportions.
- Street width.
- Landmark positions.
- Road connectivity.
- Architectural variation.
- Visual realism.

If the environment looks like a box city, continue improving it.

==================================================
PHASE 17 – PERFORMANCE
==================================================

My computer:

- Intel Core i5-6400.
- 8 GB RAM.
- Integrated graphics.
- Windows 10.

Optimize for this hardware.

Implement:

- InstancedMesh.
- Level of detail.
- Frustum culling.
- Geometry merging.
- Efficient materials.
- Texture atlases.
- Limited dynamic shadows.
- Object pooling.
- Configurable traffic.
- Efficient NPC updates.
- Chunk-based map loading.
- Memory management.

Do not render every object at maximum detail simultaneously.

Create Low and Medium graphics modes.

==================================================
PHASE 18 – PROJECT STRUCTURE
==================================================

Create separate modules:

src/
  geo/
    GeographicProjection.js
    MapBoundary.js
    OSMImporter.js
    OSMParser.js
    GeographicValidator.js

  world/
    GandhipuramWorld.js
    BuildingFootprintLoader.js
    RoadNetworkLoader.js
    LandmarkLoader.js
    TerrainBuilder.js

  procedural/
    BuildingGenerator.js
    ShopGenerator.js
    RoadMeshGenerator.js
    TreeGenerator.js
    StreetPropGenerator.js
    VehicleGenerator.js
    CharacterGenerator.js
    MaterialGenerator.js

  traffic/
    TrafficManager.js
    TrafficAI.js

  pedestrians/
    PedestrianManager.js
    PedestrianAI.js

  vehicle/
    AutoRickshaw.js
    VehicleController.js
    VehiclePhysics.js

  camera/
    CameraManager.js
    ThirdPersonCamera.js
    FirstPersonCamera.js

  missions/
    PassengerManager.js
    MissionManager.js
    FareSystem.js

  systems/
    PerformanceManager.js
    SaveSystem.js

  ui/
    GameHUD.js
    MainMenu.js
    MapLoadingUI.js

==================================================
PHASE 19 – DEVELOPMENT EXECUTION ORDER
==================================================

Do not attempt to generate everything in one step.

Stage 1:
Inspect existing project and preserve working gameplay.

Stage 2:
Import and validate actual Gandhipuram geographic data.

Stage 3:
Build the real road network.

Stage 4:
Generate actual building footprints.

Stage 5:
Generate detailed architecture.

Stage 6:
Create landmarks and bus terminals.

Stage 7:
Add street infrastructure and vegetation.

Stage 8:
Add traffic and pedestrians.

Stage 9:
Connect the auto-rickshaw and passenger missions.

Stage 10:
Perform visual refinement and optimization.

Complete and test every stage before proceeding.

==================================================
FINAL ACCEPTANCE CRITERIA
==================================================

The final result must be:

- Geographically grounded in real Gandhipuram.
- Built from actual road topology.
- Based on actual mapped building footprints.
- Correctly scaled in metres.
- Visually detailed.
- Architecturally varied.
- Recognisably Indian.
- Playable as a driving simulator.
- Compatible with desktop browsers.
- Optimized for low-end hardware.

Do not create a fictional substitute.

Do not use random box buildings.

Do not use manually downloaded 3D models.

Do not claim geographic accuracy without comparing the generated map against its source data.

FIRST ACTION:

Audit my existing project.

Then explain the geographic data collection plan, identify available real Gandhipuram features and begin Stage 1 and Stage 2.

Do not destroy or replace existing working gameplay systems.