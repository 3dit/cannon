CATALOG['createT90'] = function (options) {

    var self = this;
    var world = options.world;
    var scene = options.scene;
    var t90 = new CATALOG['Actor'](world);
    
    this.t90 = t90;
    this.step = step;

    var chassisBody = null;
    var vehicle = null; //cannon raycast vehicle
    var startPosition = options.startPosition ? options.startPosition : { x: 30, y: -30, z: 0 };
    var maxForce = 0;
    var mass = 1500;
    var requestFireGun = false;
    var spotlightColor = this.spotlightColor = options.spotlightColor ? options.spotlightColor : 0xffffff;

    var trackingLight = createSpotLight();
    var hitboxGhost = null; // THREE.Object3D wireframe ghost of chassisBody shapes

    //this.getUpdateFunction = function () {
    //    return this.step;
    //}

    this.getVehicle = function () {
        return vehicle;
    }

    init();

    function init() {
        var location = { x: 10, y: 10, z: 0 };

        buildCar();

        loadMeshAndDecorateBody(chassisBody);

        ENGINE.actors.tanks.push(self);
        ENGINE.subscribeToUpdate(self);

        function loadMeshAndDecorateBody(body) {

            function addGun(theGunMesh) {
                self.gunMesh = theGunMesh;
                self.turretMesh.add(theGunMesh);

                var gunShape = t90.meshToConvexShape(theGunMesh, 5, null);
                if (gunShape) {
                    chassisBody.addShape(gunShape, new CANNON.Vec3(-2.75, 0, 1.93));
                } else {
                    var barrelShape = new CANNON.Cylinder(0.18, 0.18, 5.4, 8);
                    var barrelQuat  = new CANNON.Quaternion();
                    barrelQuat.setFromAxisAngle(new CANNON.Vec3(0, 0, 1), Math.PI / 2);
                    chassisBody.addShape(barrelShape, new CANNON.Vec3(-2.75, 0, 1.93), barrelQuat);
                }

                // All shapes added — build wireframe ghost
                console.log('[t90] building hitbox ghost, shapes:', chassisBody.shapes.length);
                hitboxGhost = t90.buildBodyHitboxGhost(chassisBody);
                console.log('[t90] ghost children:', hitboxGhost.children.length);
                hitboxGhost.visible = !!ENGINE.settings.showHitboxes;
                scene.add(hitboxGhost);
            }

            function addTurret(theTurretMesh) {
                self.turretMesh = theTurretMesh;
                self.bodyMesh.add(self.turretMesh);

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

                var bodyShape = t90.meshToConvexShape(theBodyMesh, 5, null);
                if (bodyShape) {
                    chassisBody.addShape(bodyShape, new CANNON.Vec3(0, 0, 0));
                } else {
                    chassisBody.addShape(new CANNON.Box(new CANNON.Vec3(6, 2.8, 1.0)), new CANNON.Vec3(0, 0, 0));
                }

                t90.loadObject({
                    path: './obj/T90/turret.obj', position: { x: 0, y: 0, z: .263 },
                    scale: 1,
                    callback: addTurret
                });
            }

            t90.loadObject({
                path: './obj/T90/body.obj', position: { x: 10, y: 10, z: 0 },
                scale: 5,
                callback: addBody
            });
        }
    }

	function buildCar() {
		// chassisBody starts with NO shapes — they are added later once the OBJ
		// mesh parts load and convex hull shapes are derived from the geometry.
		chassisBody = new CANNON.Body({ mass: mass, collisionFilterGroup: ENGINE.collisionGroups.target, collisionFilterMask: ENGINE.collisionGroups.target });
		chassisBody.position.set(startPosition.x, startPosition.y, startPosition.z);
		chassisBody.angularVelocity.set(0, 0, 0);

        var options = {
            radius: 1.3,
            directionLocal: new CANNON.Vec3(0, 0, -1),
            suspensionStiffness: 30,
            suspensionRestLength: 0.3,
            frictionSlip: 15,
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

        for (var i = 0; i < vehicle.wheelInfos.length; i++) {
            var wheel = vehicle.wheelInfos[i];
            var cylinderShape = new CANNON.Cylinder(wheel.radius, wheel.radius, wheel.radius / 2, 20);
            var wheelBody = new CANNON.Body({
                mass: 0,
            });
            wheelBody.type = CANNON.Body.KINEMATIC;
            wheelBody.collisionFilterGroup = 0; // turn off collisions
            var q = new CANNON.Quaternion();
            q.setFromAxisAngle(new CANNON.Vec3(1, 0, 0), Math.PI / 2);
            wheelBody.addShape(cylinderShape, new CANNON.Vec3(), q);
            wheelBodies.push(wheelBody);

            world.addBody(wheelBody);
        }

        vehicle.chassisBody.position = new CANNON.Vec3(startPosition.x, startPosition.y, startPosition.z);

        var q = new CANNON.Quaternion();
        q.setFromAxisAngle(new CANNON.Vec3(0, 0, 1), -Math.PI / 4);
        vehicle.chassisBody.quaternion.copy(q);

    }

    function createSpotLight() {
        console.log('color is ' + spotlightColor)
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

    function updateTrackingLight() {
        var fromPoint = self.bodyWorldPosition();
        fromPoint.z += 20;
        //var toPoint = self.leadPointWorldPosition();
        var toPoint = self.bodyWorldPosition();
        trackingLight.position.copy(fromPoint);
        trackingLight.target.position.copy(toPoint);
    }

    this.fireCannon = function (up) {
        requestFireGun = true;
    }

    this.accelerate = function (up) {
        var maxForce = 15000;
        vehicle.applyEngineForce(up ? 0 : maxForce, 0);
        vehicle.applyEngineForce(up ? 0 : maxForce, 1);
        vehicle.applyEngineForce(up ? 0 : maxForce, 2);
        vehicle.applyEngineForce(up ? 0 : maxForce, 3);
    }

    this.deccelerate = function (up) {
        var maxForce = 20000;
        vehicle.applyEngineForce(up ? 0 : -maxForce, 0);
        vehicle.applyEngineForce(up ? 0 : -maxForce, 1);
        vehicle.applyEngineForce(up ? 0 : -maxForce, 2);
        vehicle.applyEngineForce(up ? 0 : -maxForce, 3);
    }

    this.turnLeft = function (up) {
        var maxSteerVal = 0.5;
        var vlen = vehicle.chassisBody.velocity.length();
        var k = 10;
        maxSteerVal = k / Math.pow(vlen, 1.1);
        if (maxSteerVal > 4) maxSteerVal = 4;
        //console.log('max steerval', maxSteerVal);
        vehicle.setSteeringValue(up ? 0 : -maxSteerVal, 0);
        vehicle.setSteeringValue(up ? 0 : -maxSteerVal, 1);
        vehicle.setSteeringValue(up ? 0 : maxSteerVal, 2);
        vehicle.setSteeringValue(up ? 0 : maxSteerVal, 3);
        turnLeftStationary(-1, vlen, up);
    }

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
        vehicle.setSteeringValue(up ? 0 : maxSteerVal, 0);
        vehicle.setSteeringValue(up ? 0 : maxSteerVal, 1);
        vehicle.setSteeringValue(up ? 0 : -maxSteerVal, 2);
        vehicle.setSteeringValue(up ? 0 : -maxSteerVal, 3);
        turnLeftStationary(1, vlen, up);
    }

    function step() {
        //var wheelBodies = vehicle.custom.wheelBodies;
        //for (var i = 0; i < vehicle.wheelInfos.length; i++) {
        //    vehicle.updateWheelTransform(i);
        //    var t = vehicle.wheelInfos[i].worldTransform;
        //    var wheelBody = vehicle.custom.wheelBodies[i];
        //    wheelBody.position.copy(t.position);
        //    wheelBody.quaternion.copy(t.quaternion);
        //}

        if (requestFireGun) {
            console.log('FIRE');
            requestFireGun = false;
            var shellMass = 50;

            var gunTipLocal = new CANNON.Vec3(-20, 0, 1.5);
            var gunBaseLocal = new CANNON.Vec3(0, 0, 1.2);
            var fireVector = new CANNON.Vec3();
            var gunTipWorld = new CANNON.Vec3();
            var gunBaseWorld = new CANNON.Vec3();

            var cq = new CANNON.Quaternion();
            cq.copy(chassisBody.quaternion);
            cq.setFromAxisAngle(new CANNON.Vec3(0, 1, 0), Math.PI / 10);

            chassisBody.pointToWorldFrame(gunTipLocal, gunTipWorld);
            chassisBody.pointToWorldFrame(gunBaseLocal, gunBaseWorld);

            fireVector = gunTipWorld.vsub(gunBaseWorld);

            fireVector.normalize();
            fireVector = fireVector.scale(10000);

            var shellBody = new CANNON.Body({ mass: shellMass, material: ENGINE.materials['common'] });
            shellBody.addShape(new CANNON.Sphere(.7));

            ENGINE.addVisual(shellBody);

            world.addBody(shellBody);

            shellBody.position.copy(gunTipWorld);

            shellBody.hasExploded = false;//got to hang this somewhere...

            shellBody.applyImpulse(fireVector, shellBody.position);

            listenFunction = function (e) {
                if (!e.contact.bi.hasExploded) {
                    shellBody.removeEventListener("collide", listenFunction);
                    //console.log("Contact between bodies:", e.contact);
                    //doExplosion(e.contact.bi.position, 200, e.contact.bi);
                    e.contact.bi.hasExploded = true;
                }
            }
            shellBody.addEventListener("collide", listenFunction);
        }

        updateTrackingLight();

        // Sync hitbox ghost with physics body
        if (hitboxGhost) {
            var show = !!ENGINE.settings.showHitboxes;
            hitboxGhost.visible = show;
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
                if (self.bodyMesh) self.bodyMesh.visible = false;
            } else {
                if (self.bodyMesh) self.bodyMesh.visible = true;
            }
        }

    };
}
