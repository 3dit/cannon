_builder = {};

_builder.jengaTower = function (location, jengaMaterial) {
	var blockTexture = THREE.ImageUtils.loadTexture('./textures/wood01.jpg');
	blockTexture.anisotropy = 132;
	var m3 = new THREE.MeshLambertMaterial({
		emmisive: 0x000000,
		color: 0xffffff,
		map: blockTexture
	});
	//var m4 = new THREE.MeshLambertMaterial({
	//    emmisive: 0x00ff00,
	//    color: 0xffffff,
	//    opacity: 0.9,
	//    alpha: 0.9,
	//    map: 'hex_grid_green.png',
	//    side: THREE.DoubleSide
	//});
	var size = 1.0;
	var mass = 60;
	var gap = 0.01;
	var jsize = 3;
	var height_count = 15;
	var rf = 0.01; //random factor multiplier
	for (var i = 0; i < height_count; i++) { // Layers
		for (var j = 0; j < 3; j++) {

			var body = new CANNON.Body({ mass: mass, material: jengaMaterial });

			var he = new CANNON.Vec3(size * jsize, size, size);
			var dx = 0;
			var dy = 1;
			if (i % 2 === 0) {
				he.set(size, size * jsize, size * .5);
				dx = 1;
				dy = 0;
			}

			var shape = new CANNON.Box(he);
			body.addShape(shape);


			var gap_adjusted = function () { return (Math.random() * (rf * rf)) + gap };
			body.position.set(
				location.x + (2 * (size + gap_adjusted()) * (j - 1) * dx) + Math.random() * rf,
				location.y + (2 * (size + gap_adjusted()) * (j - 1) * dy) + Math.random() * rf,
				location.z + (2 * (size + gap_adjusted()) * (i + 1)) + Math.random() * rf
			);

			ENGINE.world.addBody(body);


			//create a three.js shape which will be used to represent this body - gets update in event loop
			var tjsShape = new THREE.BoxGeometry(he.x * 2, he.y * 2, he.z * 2);
			var tjsMesh = new THREE.Mesh(tjsShape, m3);
			ENGINE.scene.add(tjsMesh);
			ENGINE.addToUpdateBodies({ mesh: tjsMesh, body: body });//all bodies that have to be updated in loop

			//demo.addVisual(body);

			//now that we added the visual, properties like visualref have been filled out
			//console.log(body.visualref.children[0]);
			//m3.needsUpdate = true;

			//body.visualref.children[0].material = m4;
			//body.visualref.children[0].material.needsUpdate = true;


			//body.visualref.children[0].material.emissive = { r: 0, g: 0, b: .2 };
			//body.visualref.children[0].material.color.setRGB(.1, 0, 0);
		}
	}
}


_builder.createJengaTowers = function (jengaMaterial) {
	var lcount = 4;
	var jdistance = 20;
	var xoffset = -100;
	var yoffset = 0;
	for (var ii = 0; ii < 1; ii++) {
		for (jj = 0; jj < lcount; jj++) {
			_builder.jengaTower({
				x: xoffset + (jdistance * jj), y: yoffset + (jdistance * ii), z: 0
			}, jengaMaterial);
		}
	}
}

_builder.loadt90 = function () {
	ENGINE.loadObject({
		path: './obj/t90r2.obj', position: { x: 0, y: 0, z: 0 },
		scale: 5,
		callback: function (o) {
			ENGINE.scene.add(o);
			t90 = o;
		}
	});
}

_builder.loadT90Callback = function (callbackFunc) {
	ENGINE.loadObject({
		path: './obj/t90r2.obj', position: { x: 0, y: 0, z: 0 },
		scale: 5,
		callback: callbackFunc
	});
}

_builder.createSign = function () {
	var signMesh;
	var signGeom;
	var signMats;
	var signMat;
	ENGINE.jsonLoader.load('./obj/sign.js', function (signGeom, signMats) {
		signMat = new THREE.MeshFaceMaterial(signMats);
		signMesh = new THREE.Mesh(signGeom, signMat);
		signMesh.position.y = -80;
		signMesh.position.x = -350;
		signMesh.rotation.z = -Math.PI / 4.0;
		ENGINE.scene.add(signMesh);
	});
}

//_builder.createGrid = function() {
//    var signMesh;
//    var signGeom;
//    var signMats;
//    var signMat;
//    ENGINE.jsonLoader.load('./obj/grid2.js', function (signGeom, signMats) {
//        console.log(signMats);
//        signMat = new THREE.MeshFaceMaterial(signMats);
//        signMesh = new THREE.Mesh(signGeom, signMat);
//        ENGINE.scene.add(signMesh);
//    });
//}

_builder.create3jsBall = function (groundMaterial, jengaMaterial) {

	//var sphereTexture = THREE.ImageUtils.loadTexture('./textures/DSC_0120.JPG');

	//sphereTexture.anisotropy = 132;

	var tjsMaterial = new THREE.MeshLambertMaterial({
		emmisive: 0x8830ff,
		color: 0xffffff,
		//map: sphereTexture,
		side: THREE.DoubleSide
	});
	var tjShape = new THREE.SphereGeometry(1, 32, 32);
	var tjMesh = new THREE.Mesh(tjShape, tjsMaterial);
	ENGINE.scene.add(tjMesh);
	return tjMesh;
}

_builder.createBall = function (groundMaterial, jengaMaterial) {
	//THREE.js
	var sphereTexture = THREE.ImageUtils.loadTexture('./textures/DSC_0120.JPG');
	//var texture = [];
	//var ttexture = [];
	//texture[0] = new TG.Texture(2048,2048)
	//			.add(new TG.SinX().frequency(0.05))
	//			.mul(new TG.SinX().frequency(0.08))
	//			.add(new TG.SinY().frequency(0.01))
	//			.mul(new TG.SinY().frequency(0.08))
	//			.div(new TG.Number().tint(4, 2, 1))
	//			.add(new TG.SinX().frequency(0.003).tint(0.5, 0, 0));
	//texture[1] = new TG.Texture(256, 256)
	//			.add(new TG.CheckerBoard())
	//			.add(new TG.CheckerBoard().size(2, 2).tint(0.5, 0, 0))
	//			.add(new TG.CheckerBoard().size(8, 8).tint(1, 0.5, 0.5))
	//			.sub(new TG.CheckerBoard().offset(16, 16).tint(0.5, 0.5, 0));
	//var ttexture = new THREE.Texture(texture[1].toCanvas());
	//ttexture.needsUpdate = true;
	//blockTexture.wrapS = THREE.RepeatWrapping;
	//blockTexture.wrapT = THREE.RepeatWrapping;
	sphereTexture.anisotropy = 132;
	//blockTexture.repeat.set(1, 1);
	var tjsMaterial = new THREE.MeshLambertMaterial({
		emmisive: 0x8830ff,
		color: 0xffffff,
		map: sphereTexture,
		side: THREE.DoubleSide
	});
	var tjShape = new THREE.SphereGeometry(10, 32, 32);
	var tjMesh = new THREE.Mesh(tjShape, tjsMaterial);
	ENGINE.scene.add(tjMesh);


	//CANNON
	//var cMaterial = new CANNON.Material("cMaterial");
	var cMaterial = jengaMaterial;
	// The ContactMaterial defines what happens when two materials meet.
	// In this case we want friction coefficient = 0.0 when the slippery material touches ground.

	//var sphere_ground = new CANNON.ContactMaterial(groundMaterial, cMaterial, {
	//    friction: .9,
	//    restitution: 0.3,
	//    contactEquationStiffness: 1e8,
	//    contactEquationRelaxation: 3
	//});
	//_r.world.addContactMaterial(sphere_ground);

	var body = new CANNON.Body({ mass: 2500, material: cMaterial });
	var shape = new CANNON.Sphere(10);
	body.addShape(shape);
	body.position.set(0, 40, 8);
	//body.position = { x: 0, y: 40, z: 30 };
	ENGINE.world.addBody(body);

	ENGINE.addToUpdateBodies({ mesh: tjMesh, body: body });
}

_builder.createThing = function (groundMaterial) {
	//loadObject({ path: './obj/squid_with_texture.obj', scale: 1, position: { x: 10, y: 10, z: 5 } });
	loadObject({
		path: './obj/thing.obj', callback: function (o) {
			//THREE.js
			var sphereTexture = THREE.ImageUtils.loadTexture('./textures/DSC_0120.JPG');
			//blockTexture.wrapS = THREE.RepeatWrapping;
			//blockTexture.wrapT = THREE.RepeatWrapping;
			sphereTexture.anisotropy = 132;
			//blockTexture.repeat.set(1, 1);
			var tjsMaterial = new THREE.MeshLambertMaterial({
				emmisive: 0x000000,
				color: 0xffffff,
				map: sphereTexture,
				side: THREE.DoubleSide
			});
			var tjShape = new THREE.SphereGeometry(10, 32, 32);
			var tjMesh = new THREE.Mesh(tjShape, tjsMaterial);
			ENGINE.scene.add(tjMesh);

			//CANNON
			var cMaterial = new CANNON.Material("cMaterial");
			// The ContactMaterial defines what happens when two materials meet.
			// In this case we want friction coefficient = 0.0 when the slippery material touches ground.
			var sphere_ground = new CANNON.ContactMaterial(groundMaterial, cMaterial, {
				friction: .9,
				restitution: 0.3,
				contactEquationStiffness: 1e2,
				contactEquationRelaxation: 3
			});
			ENGINE.world.addContactMaterial(sphere_ground);
			var body = new CANNON.Body({ masss: 100, material: cMaterial });
			var shape = new CANNON.Sphere(10);
			body.addShape(shape);
			EMGOME.world.addBody(body);
			body.position = { x: 0, y: 10, z: 30 };

			ENGINE.addToUpdateBodies({ mesh: tjMesh, body: body });
		}
	});
}

_builder.addBuildings = function () {
	// Aircraft collision-avoidance beacon. Rendered as a screen-aligned billboard quad
	// with a custom shader so distant viewers see a bright core + soft halo + outer
	// corona — the visual signature of a real obstruction light, not a red sphere.
	// Additive blending lets the glow read against any sky brightness.
	//
	// Note on derivation of the radial coord: we use `position.xy / halfSize` from the
	// plane geometry rather than the `uv` attribute, because Three.js r71's
	// ShaderMaterial doesn't always wire `uv` through reliably. `position` is always
	// populated, so this is the safe path.
	var beaconHalfSize = 15.0; // half-extent of the billboard quad in world units

	var beaconUniforms = {
		intensity: { type: "f", value: 3.0 },
		halfSize:  { type: "f", value: beaconHalfSize },
		coreColor: { type: "v3", value: new THREE.Vector3(1.00, 0.80, 0.86) },
		haloColor: { type: "v3", value: new THREE.Vector3(1.00, 0.92, 0.95) }
	};

	var beaconMaterial = new THREE.ShaderMaterial({
		uniforms: beaconUniforms,
		vertexShader: [
			"uniform float halfSize;",
			"varying vec2 vQuad;",
			"void main() {",
			// Normalised quad coord in [-1,1], independent of the uv attribute.
			"    vQuad = position.xy / halfSize;",
			// Screen-aligned billboard: take only the translation column of the
			// model-view matrix, then offset in view-space by the quad's local xy.
			// The quad always faces the camera regardless of where it sits.
			"    vec4 mv = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0);",
			"    mv.xy += position.xy;",
			"    gl_Position = projectionMatrix * mv;",
			"}"
		].join("\n"),
		fragmentShader: [
			"uniform float intensity;",
			"uniform vec3 coreColor;",
			"uniform vec3 haloColor;",
			"varying vec2 vQuad;",
			"void main() {",
			"    float r = length(vQuad);",
			"    if (r > 1.0) discard;",
			// Bright but not pin-point core — the lamp itself.
			"    float core = exp(-r * r * 28.0);",
			// Inner halo — strong glow that surrounds the lamp. This is the part
			// the eye reads as "this is a light source."
			"    float halo = exp(-r * r * 4.0);",
			// Outer corona — soft atmospheric scatter that fades to zero at the
			// quad edge. Wider than the halo so the gradient is unmistakable.
			"    float corona = pow(max(0.0, 1.0 - r), 2.2);",
			"    vec3 col = coreColor * core * 6.0",
			"             + haloColor * halo * 1.4",
			"             + haloColor * corona * 0.55;",
			"    gl_FragColor = vec4(col * intensity, 1.0);",
			"}"
		].join("\n"),
		transparent: true,
		blending: THREE.AdditiveBlending,
		depthWrite: false,
		depthTest: true,
		side: THREE.DoubleSide,
		fog: false
	});

	// Halo radius in world units. Buildings are scaled ×6 with a top at z≈450 and
	// sit on a 3000-unit ring, so the beacon needs to be a few hundred units across
	// for the halo gradient to be visible at game-play distance.
	var beaconSize = beaconHalfSize * 2.0;
	var beaconGeom = new THREE.PlaneGeometry(beaconSize, beaconSize);

	ENGINE.jsonLoader.load('./obj/building.js', function (geometry, materials) {
		amaterial = new THREE.MeshFaceMaterial(materials);
		var buildings = [];
		//_r.buildings = buildings;
		var r = 3000.0;
		var count = 20.0;
		total = 360 / count;
		for (var i = 0; i < total; i++) {
			aobject = new THREE.Mesh(geometry, amaterial);
			var s = 6;
			var dtor = 57.3;
			var a = ((i * total) / dtor);
			var xpos = Math.sin(a) * r;
			var ypos = Math.cos(a) * r;
			aobject.scale.set(s, s, s);
			aobject.position.y = ypos;
			aobject.position.x = xpos;
			aobject.position.z = 0;

			var lightSphere = new THREE.Mesh(beaconGeom, beaconMaterial);
			var lightPosition = new THREE.Vector3(5, 5, 200 * s);
			aobject.updateMatrixWorld(); aobject.updateMatrix();
			aobject.localToWorld(lightPosition);
			lightSphere.position.set(lightPosition.x, lightPosition.y, (75 * s) + 50);
			// Draw beacons after opaque scene so the additive glow sits on top
			// of the sky and buildings cleanly.
			lightSphere.renderOrder = 999;

			ENGINE.scene.add(aobject);
			ENGINE.scene.add(lightSphere);

			buildings.push(aobject);
		}
	});

	// Smooth flash envelope — cosine bell ramps the beacon up and down so it
	// never snaps on. ~1.2 s cadence with a ~320 ms visible flash matches typical
	// FAA L-864 obstruction-beacon timing.
	var period = 1200;
	var flashWidth = 320;
	var startTime = (typeof performance !== "undefined" && performance.now) ? performance.now() : Date.now();
	(function tickBeacon() {
		requestAnimationFrame(tickBeacon);
		var now = (typeof performance !== "undefined" && performance.now) ? performance.now() : Date.now();
		var t = ((now - startTime) % period) / flashWidth;
		var v = 0.0;
		if (t <= 1.0) {
			// 0 → 1 → 0 over the flash window, smooth at both ends.
			v = 0.5 - 0.5 * Math.cos(t * Math.PI * 2.0);
		}
		beaconUniforms.intensity.value = v;
	})();
}

_builder.createSunSphere = function (world) {
	// Add Sky Mesh
	sky = new THREE.Sky();
	ENGINE.scene.add(sky.mesh);

	// Add Sun Helper
	sunSphere = new THREE.Mesh(
		new THREE.SphereGeometry(2000, 16, 8),
		new THREE.MeshBasicMaterial({ color: 0xffffff })
	);
	sunSphere.position.y = -1000;
	sunSphere.visible = false;


	var rotWorldMatrix = new THREE.Matrix4();
	var axis = new THREE.Vector3;
	axis.x = 0;
	axis.y = 0;
	axis.z = 1;
	rotWorldMatrix.makeRotationAxis(axis.normalize(), Math.PI / 2);
	// old code for Three.JS pre r54:
	//  rotWorldMatrix.multiply(object.matrix);
	// new code for Three.JS r55+:
	rotWorldMatrix.multiply(sunSphere.matrix);                // pre-multiply

	//sunSphere.matrix = rotWorldMatrix;

	// old code for Three.js pre r49:
	// object.rotation.getRotationFromMatrix(object.matrix, object.scale);
	// old code for Three.js pre r59:
	// object.rotation.setEulerFromRotationMatrix(object.matrix);
	// code for r59+:
	sunSphere.rotation.setFromRotationMatrix(sunSphere.matrix);
	ENGINE.scene.add(sunSphere);
}

_builder.createGrid = function () {
	var cellSize = 10;
	var gridSize = 10000;
	var lineWidth = .1;
	var gridLineColor = 0x0000bb;
	var groundMaterial = new THREE.MeshPhongMaterial({
		alphaTest: 0.5,
		ambient: 0x000000,
		color: 0x000000,
		specular: 0x333333,
		emissive: 0x000000,
		shininess: 5,
	});
	var gridMaterial = new THREE.MeshPhongMaterial({
		alphaTest: 0.9,
		ambient: 0x000000,
		color: gridLineColor,
		specular: 0x333333,
		emissive: gridLineColor,
		shininess: 3
	});
	groundShape = new THREE.BoxGeometry(10000, 10000, 1);
	var groundMesh = new THREE.Mesh(groundShape, groundMaterial);
	groundMesh.position.z = -3;
	ENGINE.scene.add(groundMesh);
	var lb = -(gridSize) / 2;
	var ub = +(gridSize) / 2
	for (var j = lb; j < ub; j += cellSize) {
		var gridLineShape = new THREE.BoxGeometry(gridSize, lineWidth, .1);
		var gridLineMesh = new THREE.Mesh(gridLineShape, gridMaterial);
		gridLineMesh.position.x = 0;
		gridLineMesh.position.y = j;
		gridLineMesh.position.z = -1.95;
		ENGINE.scene.add(gridLineMesh);
		var gridLineShape = new THREE.BoxGeometry(lineWidth, gridSize, .1);
		var gridLineMesh = new THREE.Mesh(gridLineShape, gridMaterial);
		gridLineMesh.position.x = j;
		gridLineMesh.position.y = 0;
		gridLineMesh.position.z = -1.95;
		ENGINE.scene.add(gridLineMesh);
	}
}

_builder.addLights = function () {
	var light = new THREE.PointLight(0x8f7f9f);
	light.position.set(30, 30, 540);
	//light.castShadows = true;
	//light.target.position.set(0, 0, 0);
	ENGINE.scene.add(light);

	var light = new THREE.SpotLight(0xffffff);
	light.position.set(30, 30, 40);
	light.target.position.set(0, 0, 0);
	//light.castShadows = true;
	ENGINE.scene.add(light);
	ENGINE.mylight = light;

	var alight = new THREE.PointLight(0x8f8f8f);
	light.position.set(20, 130, 70);
	ENGINE.scene.add(light);

	var signSpotlight = new THREE.SpotLight(0xffffff);
	signSpotlight.position.set(0, -30, 10);
	signSpotlight.target.position.set(0, 50, 5);
	ENGINE.scene.add(signSpotlight);
}

_builder.gridFromTexture = function () {
	var groundTexture = THREE.ImageUtils.loadTexture('./textures/Grid_pdn_01.png');
	groundTexture.wrapS = THREE.RepeatWrapping;
	groundTexture.wrapT = THREE.RepeatWrapping;
	groundTexture.anisotropy = 256;
	groundTexture.repeat.set(300, 300);

	var groundMaterial = new THREE.MeshPhongMaterial({
		alphaTest: 0.9,
		ambient: 0x000000,
		color: 0xffffff,
		specular: 0x003ff,
		emissive: 0xffffff,
		shininess: 1,
		map: groundTexture,
		side: THREE.DoubleSide
	});

	var groundShape = new THREE.BoxGeometry(10000, 10000, 1);
	var groundMesh = new THREE.Mesh(groundShape, groundMaterial);
	groundMesh.position.set(0, 0, -3);
	ENGINE.scene.add(groundMesh);
}