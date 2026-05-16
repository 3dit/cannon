CATALOG.shellv2 = function (gunMesh, chassisBody) {

    //initialize
    CATALOG.Actor.call(this);
    var self = this;

    //expose
    this.step = step;
    this.post = post;

    //properties
    var shellMass = 20;
    var currentPosition = new THREE.Vector3();
    var lastPosition = new THREE.Vector3();
    var fireVector = new THREE.Vector3();
    var fireForce = 2000;
    var monitor = ENGINE.viewManager.monitorData;
    var shellBody = null;
    var lastPosition = null;
    var lastObject = null;
    var thisObject = null;
    var m_t = new THREE.MeshBasicMaterial({ color: 0xffffff });
    var m_r = new THREE.MeshBasicMaterial({ color: 0xff0000, side: THREE.DoubleSide });
    var lastMesh = null;
    var thisMesh = null;
    var unitCylinder = null;
    var utilvector = new THREE.Vector3();
    var utilMatrix = new THREE.Matrix4();
    var refCylinder = null;
    var tracerSegments = [];
    var tracerCount = 3;
    var tracerIndex = 0;
    var firstStep = true;
    var cylinderGeom = null;
    var gunTipWorld = null;
    var gunBaseWorld = null;
    var gunMeshTip = new THREE.Vector3(-.2, 0.01, 0);
    var gunMeshBase = new THREE.Vector3(-2.0, 0.01, 0);
    var gunTipVelocity = new CANNON.Vec3();
    var light = null;
    var counter = 0;

    init();

    self.engine.subscribeToUpdate(self);

    function getGunBaseWorld() {
        gunBaseWorld = gunMesh.localToWorld(gunMeshBase);
        return gunBaseWorld;
    }

    function getGunTipWorld() {
        gunTipWorld = gunMesh.localToWorld(gunMeshTip);
        return gunTipWorld;
    }

    function getGunTipVelocity() {
        var cGunTipPoint = new CANNON.Vec3(gunTipWorld.x, gunTipWorld.y, gunTipWorld.z);
        chassisBody.getVelocityAtWorldPoint(cGunTipPoint, gunTipVelocity);
        return gunTipVelocity;

    }

    function init() {

        gunMesh.updateMatrixWorld();

        getGunBaseWorld();
        getGunTipWorld();

        fireVector.copy(gunTipWorld);
        fireVector.sub(gunBaseWorld);
        fireVector.normalize();
        fireVector.multiplyScalar(fireForce);

        shellBody = new CANNON.Body({
            mass: shellMass,
            material: ENGINE.materials['common'],
            velocity: gunTipVelocity,
            position: gunBaseWorld,
            angularVelocity: new THREE.Vector3()
        });

        getGunTipVelocity();

        shellBody.addShape(new CANNON.Sphere(.1));

        //var cgeom = new THREE.CylinderGeometry(5, 5, 50, 32);
        //cgeom.center();//doesn't seem to make a difference
        ////rotate the geometry before we turn it into a shape
        ////cgeom.rotateZ(Math.PI / 2.0);//this method is not available - perhaps this is a newer method?
        //var geomMatrix = new THREE.Matrix4();
        //geomMatrix.makeRotationZ(Math.PI / 2.0);
        //cgeom.applyMatrix(geomMatrix);

        //var cylinder_mesh = new THREE.Mesh(cgeom, m_t);
        //ENGINE.scene.add(cylinder_mesh);
        ////ENGINE.syncMeshWithBody(cylinder_mesh, shellBody);

        world.addBody(shellBody);

        //gunTipWorld.x -= gunTipVelocity.x;
        //gunTipWorld.y -= gunTipVelocity.y;
        //gunTipWorld.z -= gunTipVelocity.z;


        //we don't do this here because we use 'lookAt' to orientate the shell
        //var rotateShellToMatchGunQuaternion = false;
        //if (rotateShellToMatchGunQuaternion) {
        //    var gunWorldMatrix = new THREE.Matrix4();
        //    gunWorldMatrix.copy(gunMesh.matrixWorld);
        //    var gunQuat = new THREE.Quaternion();

        //    //var rotateMatrix = new THREE.Matrix4();
        //    //rotateMatrix.makeRotationZ(Math.PI / 2.0);
        //    //var newMatrix = new THREE.Matrix4();
        //    //newMatrix.multiplyMatrices(gunWorldMatrix, rotateMatrix);

        //    //gunWorldMatrix.multiply(rotateMatrix);

        //    gunQuat.setFromRotationMatrix(gunWorldMatrix);
        //    shellBody.quaternion.copy(gunQuat);
        //}

        shellBody.hasExploded = false;//got to hang this somewhere...

        listenFunction = function (e) {
            if (!e.contact.bi.hasExploded) {
                shellBody.removeEventListener("collide", listenFunction);

                e.contact.bi.hasExploded = true;
                console.log('bang!');

                // Apply a large impulse to whatever was hit, along the shell's
                // direction of travel at the moment of contact.
                var hitBody = e.contact.bj === shellBody ? e.contact.bi : e.contact.bj;
                if (hitBody && hitBody.mass > 0) {
                    var sv = shellBody.velocity;
                    var speed = Math.sqrt(sv.x*sv.x + sv.y*sv.y + sv.z*sv.z);
                    if (speed > 0.001) {
                        var impulseScale = shellMass * fireForce * 0.18;
                        var inv = impulseScale / speed;
                        var impulse = new CANNON.Vec3(sv.x * inv, sv.y * inv, sv.z * inv);
                        // Apply at the contact point so it imparts both linear and angular motion
                        var cp = e.contact.bj === shellBody
                            ? new CANNON.Vec3(e.contact.rj.x, e.contact.rj.y, e.contact.rj.z)
                            : new CANNON.Vec3(e.contact.ri.x, e.contact.ri.y, e.contact.ri.z);
                        var worldPoint = new CANNON.Vec3(
                            hitBody.position.x + cp.x,
                            hitBody.position.y + cp.y,
                            hitBody.position.z + cp.z
                        );
                        hitBody.applyImpulse(impulse, worldPoint);
                    }
                }
            }
        }
        shellBody.addEventListener("collide", listenFunction);

        //====markers for current and last positions
        //var markerGeom = new THREE.SphereGeometry(1.0, 32, 32);
        //lastMesh = new THREE.Mesh(markerGeom, m_r);
        //thisMesh = new THREE.Mesh(markerGeom, m_t);
        // self.engine.scene.add(lastMesh);
        //ENGINE.scene.add(thisMesh);

        //create the shell visual - use cached geometry when possible
        if (self.engine.gcache.unitcylindergeom) cylinderGeom = self.engine.gcache.unitcylindergeom;
        else {
            //rotate the cylinder because by default it's pointing 90 degrees away from direction of travel
            cylinderGeom = new THREE.CylinderGeometry(5, 5, 1, 20);
            cylinderGeom.applyMatrix((new THREE.Matrix4()).makeRotationX(Math.PI / 2.0));
            self.engine.gcache.unitcylindergeom = cylinderGeom;
        }
        unitCylinder = new THREE.Mesh(cylinderGeom, m_t);
        unitCylinder.up = new THREE.Vector3(0, 0, 1);
        unitCylinder.visible = false;
        //shell visual looks backwards
        unitCylinder.position.copy(gunBaseWorld);
        //unitCylinder.lookAt(gunBaseWorld);
        self.engine.scene.add(unitCylinder);

        //lastPosition.copy(shellBody.position);

        shellBody.applyImpulse(fireVector, shellBody.position);


        //===ref cylinder for experimentation
        //var refmat = new THREE.MeshBasicMaterial({ color: 0xffffff, wireframe:true });
        //var refCylinderGeom = new THREE.CylinderGeometry(50, 50, 1000, 20);
        //var geomMatrix = new THREE.Matrix4();
        //geomMatrix.makeRotationX(Math.PI / 2.0);
        //refCylinderGeom.applyMatrix(geomMatrix);
        //refCylinder = new THREE.Mesh(refCylinderGeom, refmat);
        //refCylinder.up = new THREE.Vector3(0, 0, 1);
        //ENGINE.scene.add(refCylinder);

        light = new THREE.PointLight(0xffffff, 1.5, 100, 1);
        //light.color.setHSL(h, s, l);
        
        scene.add(light);
    }

    function initializeTracers() {
        for (var i = 0; i < tracerCount; i++) {
            var material = new THREE.MeshBasicMaterial({ color: 0xff0000 });
            var cylinder = new THREE.Mesh(cylinderGeom, material);

            tracerSegments.push({ tjs: cylinder, on: true });
        }
    }

    function post(delta) {
        light.position.copy(shellBody.position);
    }

    function step(delta) {
        //monitor.shellPoint.x = shellBody.position.x;
        //monitor.shellPoint.y = shellBody.position.y;
        //monitor.shellPoint.z = shellBody.position.z;
        //monitor.update();
        counter++;
        if (counter > 500) {
            self.engine.removeFromSimulation(self);
        }

        getGunBaseWorld();
        getGunTipWorld();

        if (firstStep) {

            //lastMesh.position.copy(gunTipWorld);
            firstStep = false;
            //shellBody.position.copy(gunTipWorld);

            lastPosition = new THREE.Vector3();

            var cGunTipWorld = new CANNON.Vec3(gunTipWorld.x, gunTipWorld.y, gunTipWorld.z);

            //thisMesh.position.copy(shellBody.position);
            //lastMesh.position.copy(lastPosition);

            var deltaLength = (utilvector.copy(shellBody.position)).sub(lastPosition).length();

            unitCylinder.scale.x = .02;
            unitCylinder.scale.y = .02;
            unitCylinder.scale.z = deltaLength;

            unitCylinder.visible = true;
            unitCylinder.position.copy(shellBody.position);
            unitCylinder.lookAt(gunTipWorld);

        }
        lastPosition.copy(shellBody.position);
        //refCylinder.lookAt((new THREE.Vector3()).copy(chassisBody.position));


    }

    function cylinderFromTo(from, to) {

    }

}

CATALOG.shellv2.prototype = Object.create(CATALOG.Actor.prototype);
CATALOG.shellv2.prototype.constructor = CATALOG.shellv2;