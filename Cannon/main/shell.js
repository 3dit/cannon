
CATALOG.shell = function () {

	//initialize
	CATALOG.Actor.call(this);
	var self = this;

	var shellType = { networked: 0, local: 1 };

	this.gunMesh = null;
	this.chassisBody = null;

	var sid, netpos, netvel, netquat, vpx, vpy, vpz, vvx, vvy, vvz, vqx, vqy, vqz, vqw;
	this.networked = false;//falg denotes this instance of shell is from signalr networked 'event'
	this.networkShellSpawned = false;

	if (arguments.length == 2) {
		this.gunMesh = arguments[0];
		this.chassisBody = arguments[1];
	}
	if (arguments.length == 11) {
		sid = arguments[0];
		vpx = arguments[1];
		vpy = arguments[2];
		vpz = arguments[3];
		vvx = arguments[4];
		vvy = arguments[5];
		vvz = arguments[6];
		vqx = arguments[7];
		vqy = arguments[8];
		vqz = arguments[9];
		vqw = arguments[10];
		netpos = new CANNON.Vec3(vpx, vpy, vpz);
		netvel = new THREE.Vector3(vvx, vvy, vvz);
		netquat = new THREE.Quaternion(vqx, vqy, vqz, vqw);
		this.networked = true;
	}


	//public properties
	this.step = step;
	this.post = post;
	this.body = null;
	this.visualRefs = visualRefs;
	this.shellType = shellType.local;
	this.isGameShell = true;

	//private properties
	var shellMass = 20;
	var currentPosition = new THREE.Vector3();
	var lastPosition = new THREE.Vector3();
	var fireVector = new THREE.Vector3();
	var fireForce = 30000; // overridden at fire time by settings.shellVelocity
	var monitor = ENGINE.viewManager.monitorData;
	var shellBody = null;
	var lastPosition = new THREE.Vector3();

	var unitCylinder = null;
	var utilvector = new THREE.Vector3();
	var utilMatrix = new THREE.Matrix4();
	var firstStep = true;
	var cylinderGeom = null;
	var lerpAmount = 1;
	var pcRadius = .1;
	var pcLength = 1;
	var collisionDampening = .99;
	var localGunTip = new THREE.Vector3(-.1, 0.01, 0);
	var localGunBase = new THREE.Vector3(-3, 0.01, 0);
	var c = new THREE.Vector3(-3, 0.01, 0);
	var gunBaseWorld = new THREE.Vector3();
	var gunTipWorld = new THREE.Vector3();
	var groundZ = -2;
	var contactOccured = false;
	var counter = 0;

	var first = true;

	init();

	function init() {
		//cache tracer/shell geometry for reuse (optimization)
		if (!self.engine.cache.shell) {
			var cylinderGeom = new THREE.CylinderGeometry(5, 5, 1, 20);
			cylinderGeom.applyMatrix((new THREE.Matrix4()).makeRotationX(Math.PI / 2.0));//rotate geometry to 'naturally' fit shell orientation to world

			//cache contact material
			var contactMaterial = new CANNON.ContactMaterial(self.engine.materials.common, self.engine.materials.groundMaterial, {
				friction: .9,
			});
			self.engine.world.addContactMaterial(contactMaterial);

			//3js material
			var material = new THREE.MeshBasicMaterial({ color: 0xffffff });
			self.engine.cache.shell = { contactMaterial: contactMaterial, cylinderGeom: cylinderGeom, material: material };
		}

		self.shellType = self.networked ? shellType.networked : shellType.local;

		switch (self.shellType) {

			case shellType.networked:

				shellBody = new CANNON.Body({
					mass: shellMass,
					material: ENGINE.materials.common,
					velocity: new CANNON.Vec3(netvel.x, netvel.y, netvel.z),
					position: netpos,
					collisionFilterGroup: self.engine.collisionGroups.projectile,
					collisionFilterMask: self.engine.collisionGroups.none
				});
				collisionSphere = new CANNON.Sphere(pcRadius);
				collisionSphere.isGameShell = true;
				shellBody.addShape(collisionSphere);
				self.engine.world.addBody(shellBody);
				shellBody.quaternion.copy(netquat);
				shellBody.hasExploded = false;//got to hang this somewhere...
				shellBody.addEventListener("collide", collideFunction);
				addShellMesh();
				lastPosition.copy(shellBody.position);
				self.engine.subscribeToUpdate(self);

				//Cheapout - networked shells follow different path between each client and initiating server, this is bad!
				//Done for now to preserve bandwidth, but makes network play flakey at best.
				shellBody.applyImpulse(fireVector, shellBody.position);

				break;



			case shellType.local:

				computeWorldGunPoints();

				fireVector.copy(gunTipWorld);
				fireVector.sub(gunBaseWorld);
				fireVector.normalize();
				fireForce = ENGINE.settings.shellVelocity * shellMass;
				fireVector.multiplyScalar(fireForce);

				var gunTipVelocity = new CANNON.Vec3();

				var cGunTipPoint = new CANNON.Vec3(gunTipWorld.x, gunTipWorld.y, gunTipWorld.z);
				self.chassisBody.getVelocityAtWorldPoint(cGunTipPoint, gunTipVelocity);//factor in gun+turret+tank velocity
				var k = .1;
				var vector = new CANNON.Vec3(gunBaseWorld.x + (Math.random() - 0.5) * k, gunBaseWorld.y + (Math.random() - 0.5) * k, gunBaseWorld.z + (Math.random() - 0.5) * k);
				shellBody = new CANNON.Body({
					mass: shellMass,
					material: ENGINE.materials.common,
					velocity: gunTipVelocity,
					position: vector,
					collisionFilterGroup: self.engine.collisionGroups.projectile,
					collisionFilterMask: self.engine.collisionGroups.none
				});

				self.body = shellBody;

				shellBody.addShape(new CANNON.Sphere(pcRadius));//use sphere for optimization of collisions, use shell geom for render (later)
				shellBody.linearDamping = 0.06; // ~6% velocity loss per second from air resistance
				self.engine.world.addBody(shellBody);

				//use gun matrix to create shell quaternion for orientation
				var gunWorldMatrix = new THREE.Matrix4();
				var gunQuat = new THREE.Quaternion();
				gunWorldMatrix.copy(self.gunMesh.matrixWorld);
				gunQuat.setFromRotationMatrix(gunWorldMatrix);
				shellBody.quaternion.copy(gunQuat);

				shellBody.hasExploded = false;//got to hang this somewhere...

				shellBody.addEventListener("collide", collideFunction);

				addShellMesh();//attach shell geom visual

				lastPosition.copy(shellBody.position);

				ENGINE.subscribeToUpdate(self);

				shellBody.applyImpulse(fireVector, shellBody.position);

				// Recoil: Newton's 3rd law — equal impulse on the chassis in the opposite direction.
				// Applied at the gun base (not center of mass) so it also pitches the tank slightly.
				var recoilFactor = 0.1;
				var recoil = new CANNON.Vec3(-fireVector.x * recoilFactor, -fireVector.y * recoilFactor, -fireVector.z * recoilFactor);
				var recoilPoint = new CANNON.Vec3(gunBaseWorld.x, gunBaseWorld.y, gunBaseWorld.z);
				self.chassisBody.applyImpulse(recoil, recoilPoint);

				break;


		}

	}

	function shave(v) {
		return Math.round(v * 1e5) / 1e5;
	}

	function collideFunction(e) {
		contactOccured = true;
		lerpAmount = 0;//no longer mangle tracer to look like it came from gun
	}

	function visualRefs() {
		return [unitCylinder];
	}

	function step(delta) {
		counter++;
		if (counter > 5000) {
			self.engine.removeFromSimulation(self);
		}

		contactOccured = false;
		//if (firstStep) {
		//    shellBody.applyImpulse(fireVector, shellBody.position);
		//    firstStep = false;
		//}


		//lastPosition.copy(shellBody.position);


	}

	function post(delta) {
		if (self.engine.networkEnabled) {
			if (!self.networked && !self.networkShellSpawned) {
				self.networkShellSpawned = true;
				var ivx = shellBody.velocity.x;
				var ivy = shellBody.velocity.y;
				var ivz = shellBody.velocity.z;
				//cheap network shell handling, needs to be better than just having a 'twin' shell being simulated independently in two different worlds because they can wind up going into 2 very different places
				self.engine.hub.server.shellFired(shellBody.position.x, shellBody.position.y, shellBody.position.z, ivx, ivy, ivz, shellBody.quaternion.x, shellBody.quaternion.y, shellBody.quaternion.z, shellBody.quaternion.w);
			}
		}

		//special camera in shell effect
		if (self.engine.settings.shellcamforward || self.engine.settings.shellcamreverse) self.engine.reportCameraOverride(shellBody.position, lastPosition);



		//========== Use raycaster to determine shell strikes ================
		//Use raycaster because that will simulate intersections of high velocity bodies with targets of interest,
		//whereas standard CANNON collision detection will not (due to fact CANNON does not support continuous collision detection)
		var lastPos = new CANNON.Vec3(lastPosition.x, lastPosition.y, lastPosition.z);
		var nextPos = new CANNON.Vec3(shellBody.position.x, shellBody.position.y, shellBody.position.z);

		//We can (possibly) also use Three.js ray casting to check for collisions against acutal 3d geometry,
		//which may give us awesome collision percision against tank models/ other targets

		var dx = nextPos.x - lastPos.x;
		var dy = nextPos.y - lastPos.y;
		var dz = nextPos.z - lastPos.z;

		var ray = new CANNON.Ray(lastPos, nextPos);
		ray.collisionFilterGroup = self.engine.collisionGroups.projectile;
		ray.collisionFilterMask = self.engine.collisionGroups.target;
		ray.skipBackfaces = true;
		var rcr = new CANNON.RaycastResult();
		ray.intersectWorld(self.engine.world, { mode: CANNON.Ray.CLOSEST, result: rcr });

		self.engine.viewManager.monitorData.sv = { v: 'shellspeed ' + (shellBody.velocity.length()) };

		if (rcr.body != null && !rcr.body.isGameShell) {
			var hitPointWorld  = rcr.hitPointWorld;
			var hitNormalWorld = rcr.hitNormalWorld;

			// Angle of incidence: cosAngle = 1 → perpendicular strike, ≈0 → grazing
			var velUnit = new CANNON.Vec3();
			shellBody.velocity.unit(velUnit);
			var cosAngle = Math.abs(velUnit.dot(hitNormalWorld));

			// Only extreme near-parallel shots have any chance of deflecting.
			var deflectChance = cosAngle > 0.15 ? 0.0 :
			                    cosAngle > 0.07 ? 0.04 :
			                    0.07; // max ~7% even at truly grazing angle

			if (Math.random() < deflectChance) {
				// ---- RICOCHET / DEFLECT ----
				var deltaVector = new CANNON.Vec3(dx, dy, dz);
				var velocity = shellBody.velocity.length();
				var N_dot_Normal = hitNormalWorld.dot(deltaVector) * -2.0;
				var reflectionVector = deltaVector.vadd(hitNormalWorld.scale(N_dot_Normal));
				reflectionVector.normalize();
				// Grazing shots retain more energy than steep hits
				var dampFactor = 0.88 - cosAngle * 0.35;
				reflectionVector = reflectionVector.scale(velocity * dampFactor);

				if (reflectionVector.dot(hitNormalWorld) < 0) {
					reflectionVector = hitNormalWorld.scale(velocity * 0.65);
				}

				shellBody.position.set(
					hitPointWorld.x + hitNormalWorld.x * pcRadius * 2,
					hitPointWorld.y + hitNormalWorld.y * pcRadius * 2,
					hitPointWorld.z + hitNormalWorld.z * pcRadius * 2
				);
				shellBody.velocity.copy(reflectionVector);
				shellBody.angularVelocity.set(0, 0, 0);

			} else {
				// ---- DETONATE ----
				new CATALOG.detonation(hitPointWorld, hitNormalWorld, shellBody.velocity, shellBody.velocity.length());
				shellBody.removeEventListener('collide', collideFunction);
				unitCylinder.visible = false;
				self.engine.removeFromSimulation(self);
				return; // skip tracer/velocity-threshold code below — actor is done
			}
		}



		var deltaLength = (utilvector.copy(shellBody.position)).sub(lastPosition).length();
		unitCylinder.scale.x = pcRadius;
		unitCylinder.scale.y = pcRadius;
		unitCylinder.scale.z = deltaLength * pcLength;

		unitCylinder.visible = true;
		unitCylinder.position.copy(shellBody.position);



		var vectorToLookAt = new THREE.Vector3();
		vectorToLookAt.copy(lastPosition);

		if (!self.networked) {
			var gunTipWorld = self.gunMesh.localToWorld(new THREE.Vector3(-3, 0.01, 0));
			vectorToLookAt.lerp(gunTipWorld, lerpAmount);
			lerpAmount -= .1;//should be dependent on delta
			if (lerpAmount < 0) lerpAmount = 0;
		}

		unitCylinder.lookAt(vectorToLookAt);

		lastPosition.copy(shellBody.position);

		//simulate friction against ground
		if ((Math.abs(shellBody.position.z - groundZ) < (pcRadius * 2)) || contactOccured) {
			shellBody.velocity.scale(0.7, shellBody.velocity);//I don't think this works
		}

		if (shellBody.velocity.length() < .1) {
			shellBody.removeEventListener("collide", collideFunction);
			self.engine.removeFromSimulation(self);
		}
		//self.engine.viewManager.monitorData.q = { o: 'speed ' + (shellBody.velocity.length()) };
	}

	function cylinderFromTo(from, to) {

	}

	function addShellMesh() {
		unitCylinder = new THREE.Mesh(self.engine.cache.shell.cylinderGeom, self.engine.cache.shell.material);
		unitCylinder.up = new THREE.Vector3(0, 0, 1);
		unitCylinder.visible = false;
		self.engine.scene.add(unitCylinder);
	}

	function computeWorldGunPoints() {
		gunBaseWorld = self.gunMesh.localToWorld(localGunTip);
		gunTipWorld = self.gunMesh.localToWorld(localGunBase);
	}

}

CATALOG.shell.prototype = Object.create(CATALOG.Actor.prototype);
CATALOG.shell.prototype.constructor = CATALOG.shell;
