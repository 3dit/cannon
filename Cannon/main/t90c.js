CATALOG['T90c'] = function (options) {

	var self = this;

	var world = options.world;
	var scene = options.scene;
	var t90 = new CATALOG['Actor'](world);
	this.turretMesh = null;
	this.gunMesh = null;
	this.requestRotation = 0;
	this.requestedElevation = 0;
	this.lastFireTime = 0;

	this.gunMoveFactor = 0.01;//gun elevation speed factor under control of gamepad
	this.turrentMoveFactor = 0.025;//turret rotation speed factor under control of gamepad
	this.gunElevation = 0;
	this.gunTurretRotation = 0;
	this.recenterTurretMode = false;
	this.recenterElevationMode = false;

	this.velocity = 0;
	this.prePosition = { x: 0, y: 0, z: 0 };
	this.postPosition = { x: 0, y: 0, z: 0 };

	var fireInterval = this.fireInterval = 500;

	var engineForce0 = 0;
	var engineForce1 = 0;
	var engineForce2 = 0;
	var engineForce3 = 0;
	var steeringValue0 = 0;
	var steeringValue1 = 0;
	var steeringValue2 = 0;
	var steeringValue3 = 0;

	this.t90 = t90;
	//this.step = step;

	var chassisBody = this.cbody = null;
	var vehicle = this.rvehicle = null; //cannon raycast vehicle
	var startPosition = options.startPosition ? options.startPosition : { x: 30, y: -30, z: 0 };
	var maxForce = 0;
	var mass = 1500;
	var requestFireGun = false;
	var spotlightColor = this.spotlightColor = options.spotlightColor ? options.spotlightColor : 0xffffff;

	var trackingLight = createSpotLight();
	var hitboxGhost = null; // THREE.Object3D holding wireframe ghost shapes

	this.getVehicle = function () {
		return vehicle;
	}

	init();

	function init(callbackFunc) {
		var location = { x: 10, y: 10, z: 0 };
		
		buildCar();

		loadMeshAndDecorateBody();

		ENGINE.actors.tanks.push(self);
		ENGINE.subscribeToUpdate(self);

		function addGun(theGunMesh) {
			self.gunMesh = theGunMesh;
			self.turretMesh.add(theGunMesh);

			// Gun barrel: scale=1, positioned at x=-0.55, z=0.123 relative to turret.
			// The turret itself is at z=1.315 on the chassis, so barrel world-Z ≈ 1.93.
			// We use a thin convex hull; fallback is a long cylinder along X.
			var gunShape = t90.meshToConvexShape(theGunMesh, 5, null);
			if (gunShape) {
				chassisBody.addShape(gunShape, new CANNON.Vec3(-2.75, 0, 1.93));
			} else {
				var barrelShape = new CANNON.Cylinder(0.18, 0.18, 5.4, 8);
				var barrelQuat  = new CANNON.Quaternion();
				barrelQuat.setFromAxisAngle(new CANNON.Vec3(0, 0, 1), Math.PI / 2);
				chassisBody.addShape(barrelShape, new CANNON.Vec3(-2.75, 0, 1.93), barrelQuat);
			}

			// All shapes are now on chassisBody — build the wireframe ghost.
			hitboxGhost = t90.buildBodyHitboxGhost(chassisBody);
			hitboxGhost.visible = !!ENGINE.settings.showHitboxes;
			scene.add(hitboxGhost);

			if (options.callback) options.callback();
			if (callbackFunc) callbackFunc(self);
		}

		function addTurret(theTurretMesh) {
			self.turretMesh = theTurretMesh;
			self.bodyMesh.add(self.turretMesh);

			// Turret mesh is scale=1 and positioned at z=0.263 (in body-local units × 5 = 1.315 world).
			// We add the hull shape offset by that amount on Z so it sits on top of the hull.
			var turretOffset = new THREE.Vector3(0, 0, 0); // mesh position already encoded in vertices
			var turretShape = t90.meshToConvexShape(theTurretMesh, 5, null);
			if (turretShape) {
				chassisBody.addShape(turretShape, new CANNON.Vec3(0, 0, 1.315));
			} else {
				chassisBody.addShape(new CANNON.Box(new CANNON.Vec3(2.5, 1.45, 0.95)), new CANNON.Vec3(0.5, 0, 1.9));
			}

			t90.loadObject({
				path: './obj/T90/gun.obj', position: { x: -.55, y: 0, z: .123 },
				scale: 1,
				callback: addGun
			});
		}

		function addBody(theBodyMesh) {
			self.bodyMesh = theBodyMesh;
			scene.add(self.bodyMesh);
			ENGINE.syncMeshWithBody(theBodyMesh, chassisBody);

			// Derive a convex-hull collision shape directly from the body geometry.
			// The mesh is loaded at scale 5 and positioned at 'location', so we pass
			// scale=5 and no offset — the hull sits at the chassis body origin.
			var bodyShape = t90.meshToConvexShape(theBodyMesh, 5, null);
			if (bodyShape) {
				chassisBody.addShape(bodyShape, new CANNON.Vec3(0, 0, 0));
			} else {
				// Fallback: coarse hull box if convex construction fails
				chassisBody.addShape(new CANNON.Box(new CANNON.Vec3(6, 2.8, 1.0)), new CANNON.Vec3(0, 0, 0));
			}

			t90.loadObject({
				path: './obj/T90/turret.obj', position: { x: 0, y: 0, z: .263 },
				scale: 1,
				callback: addTurret
			});
		}

		function loadMeshAndDecorateBody() {
			t90.loadObject({
				path: './obj/T90/body.obj', position: location,
				scale: 5,
				callback: addBody
			});
		}
	}

	function buildCar() {
		// chassisBody starts with NO collision shapes — they are added later in
		// addBody / addTurret / addGun once the OBJ meshes have loaded and we can
		// derive accurate convex-hull shapes from the actual geometry.
		chassisBody = new CANNON.Body({ mass: mass, collisionFilterGroup: ENGINE.collisionGroups.target, collisionFilterMask: ENGINE.collisionGroups.target });
		chassisBody.position.set(location.x + 10, location.y, location.z + 2.0);
		chassisBody.angularVelocity.set(0, 0, 0);
		chassisBody.linearDamping = .3;


		var options = {
			radius: 1.3,
			directionLocal: new CANNON.Vec3(0, 0, -1),
			suspensionStiffness: 30,
			suspensionRestLength: 0.3,
			frictionSlip: 35,
			dampingRelaxation: 2.3,
			dampingCompression: 4.4,
			maxSuspensionForce: 100000,
			rollInfluence: 0.01,
			axleLocal: new CANNON.Vec3(0, 2, 0),
			chassisConnectionPointLocal: new CANNON.Vec3(1, 1, 0),
			maxSuspensionTravel: 4,
			customSlidingRotationalSpeed: -2,
			useCustomSlidingRotationalSpeed: true
		};

		// Create the vehicle
		vehicle = new CANNON.RaycastVehicle({
			chassisBody: chassisBody,
		});
		vehicle.custom = {
		};

		var ttw = 2.4;
		var ttl = 5.2;

		options.chassisConnectionPointLocal.set(ttl, ttw, 0);
		vehicle.addWheel(options);

		options.chassisConnectionPointLocal.set(ttl, -ttw, 0);
		vehicle.addWheel(options);

		options.chassisConnectionPointLocal.set(-ttl, ttw, 0);
		vehicle.addWheel(options);

		options.chassisConnectionPointLocal.set(-ttl, -ttw, 0);
		vehicle.addWheel(options);

		vehicle.addToWorld(world);

		//var invisibleMaterial = new THREE.MeshBasicMaterial({ color: 0xff0000, transparent: true, opacity: 0.0 })
		var wheelBodies = [];
		vehicle.custom.wheelBodies = wheelBodies;
		var util_cq = new CANNON.Quaternion();

		for (var i = 0; i < vehicle.wheelInfos.length; i++) {
			var wheel = vehicle.wheelInfos[i];
			var cylinderShape = new CANNON.Cylinder(wheel.radius, wheel.radius, wheel.radius / 2, 6);
			var wheelBody = new CANNON.Body({
				mass: 0,
			});
			wheelBody.type = CANNON.Body.KINEMATIC;
			wheelBody.collisionFilterGroup = 0; // turn off collisions
			util_cq.setFromAxisAngle(new CANNON.Vec3(1, 0, 0), Math.PI / 2);
			wheelBody.addShape(cylinderShape, new CANNON.Vec3(), util_cq);
			wheelBodies.push(wheelBody);

			world.addBody(wheelBody);
		}

		vehicle.chassisBody.position = new CANNON.Vec3(startPosition.x, startPosition.y, startPosition.z);

		
		util_cq.setFromAxisAngle(new CANNON.Vec3(0, 0, 1), -Math.PI / 4);
		vehicle.chassisBody.quaternion.copy(util_cq);

	}

	function createSpotLight() {
		//console.log('color is ' + spotlightColor)
		var spotlight = new THREE.SpotLight(self.spotlightColor, 1.0, 50000, Math.PI / 3.0, 10.0, 1, true);
		spotlight.position.set(30, 30, 40);
		spotlight.target.position.set(0, 0, 0);
		ENGINE.scene.add(spotlight);
		return spotlight;
	}

	function getChassisBody() { return chassisBody; };

	this.setHitboxVisible = function (visible) {
		if (hitboxGhost) hitboxGhost.visible = !!visible;
	};

	//world point in front and ahead of vehicle
	this.leadPointWorldPosition = function () {
		var lp = { x: 30, y: 0, z: 5 };
		return chassisBody.pointToWorldFrame(lp);
	}

	this.bodyWorldPosition = function () {
		return chassisBody.pointToWorldFrame({ x: 0, y: 0, z: 0 });
	}

	//use this to allow engine to trace where the tank is in order to transmit that via network - the other side only sees the 3js 'ghost' of the tank
	this.bodyMeshWorldPosition = function () {
		var mw = self.bodyMesh.matrixWorld;
		var vector = new THREE.Vector3();
		vector.setFromMatrixPosition(mw);
		return vector;
	}
	//decompose matrix ready to send via network
	this.bodyMeshSimplifiedMatrix = function () {
		const c = 1e3;
		var mw = self.bodyMesh.matrixWorld;
		var s = '';
		for (var i = 0; i < 16; i++) {
			if (s != '') s += '|';
			s += Math.round(mw.elements[i] * c) / c;
		}
		return s;
	}

	//decompose position, rotation
	this.bodyMeshPR = function () {
		const c = 1e4;
		var position = self.bodyMesh.position;
		var quaternion = self.bodyMesh.quaternion;
		var s = '';
		s += Math.round(position.x * c) / c;
		s += '|' + Math.round(position.y * c) / c;
		s += '|' + Math.round(position.z * c) / c;
		s += '|' + Math.round(quaternion.x * c) / c;
		s += '|' + Math.round(quaternion.y * c) / c;
		s += '|' + Math.round(quaternion.z * c) / c;
		s += '|' + Math.round(quaternion.w * c) / c;
		return s;
	}

	this.decomposeBodyMeshMatrix = function () {
		var mw = self.bodyMesh.matrixWorld;
		var p, q, s;
		mw.decompose(p, q, s);
		return [p, q, s];
	}

	function updateTrackingLight() {
		var fromPoint = self.bodyWorldPosition();
		fromPoint.z += 20;
		//var toPoint = self.leadPointWorldPosition();
		var toPoint = self.bodyWorldPosition();
		trackingLight.position.copy(fromPoint);
		trackingLight.target.position.copy(toPoint);
	}

	this.fireCannon = function (up) {
		requestFireGun = up ? false : true;
	}

	this.requestTurretRotation = function (r) {
		self.requestRotation = r;
	}

	this.requestGunElevation = function (r) {
		self.requestedElevation = r;
	}

	this.recenterTurret = function () {
		self.recenterTurretMode = true;
		self.recenterElevationMode = true;
	}

	this.setTurretRotation = function () {
		//var lookAtLocal = new THREE.Vector3(Math.sin(r), Math.cos(r), 0);
		if (self.recenterTurretMode == true) {
			self.gunTurretRotation *= .9;
			if (Math.abs(self.gunTurretRotation) < 0.025) {
				self.gunTurretRotation = 0;
				self.recenterTurretMode = false;
			}
		} else {
			var v = self.requestRotation;
			//v = Math.round(v * 15) / 15;
			var r = 0;
			if (v < -0.0001 || v > 0.0001) {
				r = v * self.gunMoveFactor;
				self.recenterTurretMode = false;
			}
			self.gunTurretRotation += Math.pow(Math.abs(r), 0.9) * Math.sign(r);
			self.gunTurretRotation += r;
		}

		if (self.turretMesh) {
			self.turretMesh.matrix.identity();
			var m = new THREE.Matrix4();
			m.identity();
			m.makeRotationZ(-self.gunTurretRotation);
			self.turretMesh.applyMatrix(m);
			self.turretMesh.translateZ(.264);
			self.turretMesh.updateMatrixWorld();

		}
	}

	this.setTurretGunElevation = function () {
		if (self.recenterElevationMode == true) {
			self.gunElevation *= .9;
			if (Math.abs(self.gunElevation) < 0.025) {
				self.gunElevation = 0;
				self.recenterElevationMode = false;
			}
		} else {
			var v = self.requestedElevation;
			v = Math.round(v * 15) / 15;
			var r = 0;
			if (v < -0.1 || v > 0.1) {
				r = v * self.gunMoveFactor;
				if (this.turretSuperFineControlMode) r *= .05;
				self.recenterElevationMode = false;
			}
			self.gunElevation += r;
		}

		if (self.gunMesh) {
			self.gunMesh.matrix.identity();
			var m = new THREE.Matrix4();
			m.matrixAutoUpdate = false;
			var m2 = new THREE.Matrix4();
			m2.setPosition(new THREE.Vector3(-0.55, 0, .264 / 2.0));
			m.makeRotationY(self.gunElevation);
			self.gunMesh.applyMatrix(m2.multiply(m));
			self.turretMesh.updateMatrixWorld();
			self.gunMesh.updateMatrixWorld();
		}
	}

	this.KAccelerate = function () {
		maxForce = 15000;
		engineForce0 += maxForce;
		engineForce1 += maxForce;
		engineForce2 += maxForce;
		engineForce3 += maxForce;

	}

	this.KDeccelerate = function () {
		var maxForce = 20000;
		engineForce0 += -maxForce;
		engineForce1 += -maxForce;
		engineForce2 += -maxForce;
		engineForce3 += -maxForce;
	}

	//yet another experimental turn function
	this.XXXKTurnLeft = function () {
		
		var maxForce = -100000;
		var f1 = 2.0 / (Math.pow(self.velocity * 0.5, 1.2) + 1);
		var k = 50;
		steerForce = - 1/f1;
		steeringValue0 += steerForce;
		steeringValue1 += steerForce;
		ENGINE.viewManager.monitorData.f1 = { output: f1 };
		ENGINE.viewManager.monitorData.sf = { output: 'sf ' + steerForce };
		var adjusted = f1 * maxForce;
		engineForce0 += -adjusted;
		engineForce1 += adjusted;
		engineForce2 += -adjusted;
		engineForce3 += adjusted;
	}

	this.KTurnLeft = function (factor) {
		if (arguments.length == 0) factor = 1;
		var maxForce = 100000 * factor;
		engineForce0 += maxForce;
		engineForce1 += -maxForce;
		engineForce2 += maxForce;
		engineForce3 += -maxForce;
	}

	this.KTurnRight = function (factor) {
		if (arguments.length == 0) factor = 1;
		var maxForce = 100000 * factor;
		engineForce0 += -maxForce;
		engineForce1 += maxForce;
		engineForce2 += -maxForce;
		engineForce3 += maxForce;
	}


	this.accelerate = function (up) {
		console.log('a');
		var maxForce = 15000;
		engineForce0 += up ? 0 : maxForce;
		engineForce1 += up ? 0 : maxForce;
		engineForce2 += up ? 0 : maxForce;
		engineForce3 += up ? 0 : maxForce;
	}

	this.accelerateIncrement = function (i) {
		var maxForce = 150000;

		engineForce0 += (maxForce * i);
		engineForce1 += (maxForce * i);
		engineForce2 += (maxForce * i);
		engineForce3 += (maxForce * i);
	}

	this.deccelerate = function (up) {
		console.log('d');
		var maxForce = 20000;
		engineForce0 += (up ? 0 : -maxForce);
		engineForce1 += (up ? 0 : -maxForce);
		engineForce2 += (up ? 0 : -maxForce);
		engineForce3 += (up ? 0 : -maxForce);
	}

	this.coast = function () {
		engineForce0 *= .999;
		engineForce1 *= .999;
		engineForce2 *= .999;
		engineForce3 *= .999;
	}

	this.turnLeft = function (up) {

		if (up) {
			//engineForce0 = 50000;
			//engineForce1 = -50000;
			//engineForce2 = 50000;
			//engineForce3 = -50000;
		} else {
			//engineForce0 = 0;
			//engineForce1 = 0;
			//engineForce2 = 0;
			//engineForce3 = 0;
		}

		if (!up) {
			t = 50;
			var vlen = vehicle.chassisBody.velocity.length();
			var k = 10;
			maxSteerVal = k * t / Math.pow(vlen, 1.1);
			if (maxSteerVal > 14) maxSteerVal = 4;
			if (maxSteerVal < -14) maxSteerVal = -4;
			//console.log('max steerval', maxSteerVal);

			steeringValue0 += (-maxSteerVal);
			steeringValue1 += (-maxSteerVal);
			steeringValue2 += (maxSteerVal);
			steeringValue3 += (maxSteerVal);
		}
		var maxSteerVal = 0.5;
		var vlen = vehicle.chassisBody.velocity.length();
		var k = 10;
		maxSteerVal = k / Math.pow(vlen, 1.1);
		if (maxSteerVal > 4) maxSteerVal = 4;
		//console.log('max steerval', maxSteerVal);
		steeringValue0 += (up ? 0 : -maxSteerVal);
		steeringValue1 += (up ? 0 : -maxSteerVal);
		steeringValue2 += (up ? 0 : maxSteerVal);
		steeringValue3 += (up ? 0 : maxSteerVal);
		turnLeftStationary(-1, vlen, up);
	}

	function ti(t) {
		var vlen = vehicle.chassisBody.velocity.length();
		if (vlen > 2.5) {
			//for velocities which are high enough, use this method to turn tank
			var k = 10;
			maxSteerVal = k * t / Math.pow(vlen, 1.1);
			if (maxSteerVal > 4) maxSteerVal = 4;
			if (maxSteerVal < -4) maxSteerVal = -4;
			//console.log('max steerval', maxSteerVal);

			steeringValue0 += (-maxSteerVal);
			steeringValue1 += (-maxSteerVal);
			steeringValue2 += (maxSteerVal);
			steeringValue3 += (maxSteerVal);
		} else {
			//for velocities that are low, use same method as keyboard method, which turns tank cleanly at low speeds
			if (t < -0.05) {
				self.KTurnRight((Math.abs(t)) * 2.5);
			} else if (t > 0.05) {
				self.KTurnLeft((Math.abs(t)) * 2.5);
			}
		}
	}

	this.turnIncrement = ti;

	function turnLeftStationary(polarity, velocity, up) {
		return;

		var maxForce = 4000;
		if (up) maxForce = 0;

		var k = 2.0;
		j = 1.0 / 1.0;
		maxForce = k * maxForce / Math.pow(j * velocity, 1.1) * polarity;

		var lp = self.leadPointWorldPosition();
		impulse = { x: (-1000 * polarity), y: 0, z: 0 };
		vehicle.chassisBody.applyImpulse(impulse, lp);

		//console.log('tleft ' + velocity);
		vehicle.applyEngineForce(up ? 0 : (-1 * maxForce), 0);
		vehicle.applyEngineForce(up ? 0 : (1 * maxForce), 1);
		vehicle.applyEngineForce(up ? 0 : (-1 * maxForce), 2);
		vehicle.applyEngineForce(up ? 0 : (1 * maxForce), 3);

		if (velocity <= 3) {
			vehicle.setSteeringValue(0, 0);
			vehicle.setSteeringValue(0, 1);
			vehicle.setSteeringValue(0, 2);
			vehicle.setSteeringValue(0, 3);
		}
	}

	this.turnRight = function (up) {
		var maxSteerVal = 0.5;
		var vlen = vehicle.chassisBody.velocity.length();
		var k = 10;
		maxSteerVal = k / Math.pow(vlen, 1.1);
		steeringValue0 += (up ? 0 : maxSteerVal);
		steeringValue1 += (up ? 0 : maxSteerVal);
		steeringValue2 += (up ? 0 : -maxSteerVal);
		steeringValue3 += (up ? 0 : -maxSteerVal);
		turnLeftStationary(1, vlen, up);
	}

	this.step = function (delta) {


		vehicle.applyEngineForce(engineForce0, 0);
		vehicle.applyEngineForce(engineForce1, 1);
		vehicle.applyEngineForce(engineForce2, 2);
		vehicle.applyEngineForce(engineForce3, 3);
		engineForce0 = 0;
		engineForce1 = 0;
		engineForce2 = 0;
		engineForce3 = 0;
		vehicle.setSteeringValue(steeringValue0, 0);
		vehicle.setSteeringValue(steeringValue1, 1);
		vehicle.setSteeringValue(steeringValue2, 2);
		vehicle.setSteeringValue(steeringValue3, 3);
		steeringValue0 = 0;
		steeringValue1 = 0;
		steeringValue2 = 0;
		steeringValue3 = 0;

		self.setTurretRotation();
		self.setTurretGunElevation();
		if (self.turretMesh) self.turretMesh.updateMatrixWorld();
		if (self.gunMesh) self.gunMesh.updateMatrixWorld();

		// Keep hitbox ghost in sync with the physics body
		if (hitboxGhost) {
			hitboxGhost.visible = !!ENGINE.settings.showHitboxes;
			if (hitboxGhost.visible) {
				hitboxGhost.position.set(
					chassisBody.position.x,
					chassisBody.position.y,
					chassisBody.position.z
				);
				hitboxGhost.quaternion.set(
					chassisBody.quaternion.x,
					chassisBody.quaternion.y,
					chassisBody.quaternion.z,
					chassisBody.quaternion.w
				);
				// Hide all tank visual parts
				if (self.bodyMesh)   self.bodyMesh.visible   = false;
				if (self.turretMesh) self.turretMesh.visible = false;
				if (self.gunMesh)    self.gunMesh.visible    = false;
			} else {
				// Restore all tank visual parts
				if (self.bodyMesh)   self.bodyMesh.visible   = true;
				if (self.turretMesh) self.turretMesh.visible = true;
				if (self.gunMesh)    self.gunMesh.visible    = true;
			}
		}

		if (requestFireGun) {
			if ((Date.now() - self.lastFireTime) > self.fireInterval)
				self.lastFireTime = 0;

			if (self.lastFireTime == 0) {
				self.lastFireTime = Date.now();

				var shell = new CATALOG.shell(self.gunMesh, chassisBody);
			}
		}

		self.velocity = vehicle.chassisBody.velocity.length();
		var roundedVelocity = Math.round(self.velocity * 10) / 10.0;
		ENGINE.viewManager.monitorData.v = { output: roundedVelocity };
		$('#svg_velocity').text(roundedVelocity);

		self.prePosition.x = vehicle.chassisBody.position.x;
		self.prePosition.y = vehicle.chassisBody.position.y;
		self.prePosition.z = vehicle.chassisBody.position.z;
	};

	this.post = function (delta) {
		//if (self.turretMesh) self.turretMesh.updateMatrixWorld();
		//if (self.gunMesh) self.gunMesh.updateMatrixWorld();
		//if (requestFireGun) {
		//    if ((Date.now() - self.lastFireTime) > self.fireInterval)
		//        self.lastFireTime = 0;

		//    if (self.lastFireTime == 0) {
		//        self.lastFireTime = Date.now();

		//        var shell = new CATALOG.shell(self.gunMesh, chassisBody);
		//    }
		//}

		updateTrackingLight();//if updated before physics step, I believe updating tracking light can cause flicker

		//DELTA experiment
		self.postPosition.x = vehicle.chassisBody.position.x;
		self.postPosition.y = vehicle.chassisBody.position.y;
		self.postPosition.z = vehicle.chassisBody.position.z;
		self.delta = { x: self.postPosition.x - self.prePosition.x, y: self.postPosition.y - self.prePosition.y, z: self.postPosition.z - self.prePosition.z };

		//delta feedback on svg hub, should be in its own hud class
		var dxm = Math.floor(self.delta.x * 10.0);
		var dym = Math.floor(self.delta.y * 10.0);
		var dzm = Math.floor(self.delta.z * 10.0);
		var dxd = dxm / 10.0;
		var dyd = dym / 10.0;
		var dzd = dzm / 10.0;
		var dx = (dxd >= 0 ? '+' : '') + Math.floor(dxd) == dxd ? dxd + ".0" : dxd + '';
		var dy = (dyd >= 0 ? '+' : '') + Math.floor(dyd) == dyd ? dyd + ".0" : dyd + '';
		var dz = (dzd >= 0 ? '+' : '') + Math.floor(dzd) == dzd ? dzd + ".0" : dzd + '';

		var d = Math.round(delta * 1000) + ' ms';

		$("#delta_vel_x").text(dx);
		$("#delta_vel_y").text(dy);
		$("#delta_vel_z").text(dz);
		$("#delta_val").text(d);


		////NOW APPLY SIMULATED "DRAG", or FRICTION - this is in addition to chassisBody.linearDamping
		//chassisBody.linearDamping = 0.5;
		//const fk = 2800;//force constant
		//self.velocity = vehicle.chassisBody.velocity.length();
		//if (self.velocity > 0) {
		//	var va = self.velocity;
		//	var ff = (1.0 /  Math.abs(Math.pow(va, .1))) * fk * delta;
		//	var ov = new CANNON.Vec3(-self.delta.x, -self.delta.y, -self.delta.z);
		//	ov.normalize();
		//	ov = ov.scale(ff, ov);
		//	chassisBody.applyImpulse(ov, chassisBody.position);
		//}




	}
}
