CATALOG = {};

ENGINE_FUNC = function () {

    var self = this;

    //instance vars
    var actors = {};

    this.cache = {};
    this.state = { actorIdTracker: 0 };
    this.getView = getView;
    this.addToUpdateBodies = addToUpdateBodies;
    this.syncMeshWithBody = syncMeshWithBody;
    this.getActors = getActors;
    this.subscribeToUpdate = subscribeToUpdate;
    this.unsubscribeToUpdate = unsubscribeToUpdate;
    this.removeFromSimulation = removeFromSimulation;//waits till end of eventLoop, then removes that actor and bodies from physics sim and visualrefs
	this.getUpdateBodies = getUpdateBodies;
	this.recomposeSimplifiedMatrix = recomposeSimplifiedMatrix;
	this.recomposePR = recomposePR;
    this.world;
    this.scene = null;
	this.actors = actors;

	this.keystate = { lk: false, rk: false, fk: false, bk: false };

    this.appUpdateCallback = null;

    this.reportCameraOverride = reportCameraOverride;
    this.resetCameraOverride = resetCameraOverride;
    this.overrideFrom   = new THREE.Vector3();
    this.overrideTo     = new THREE.Vector3();
    this.overrideActive = false;

    this.mobileMode = true;//default to true until we can determine it's not mobile

    this.updateBodies = []; //list of object with body/mesh properties used to sync bodies and meshes
    this.updateList = []; //list of actors which are to be included in stepping/poststepping of simulation
    this.simBodies = [];
    var camCar1;
    var camCar2;
    var camCar;
    var index = 1;
    this.SimWorld;
    this.renderer = null;
    this.materials = {};
    this.gui = null;
    this.lastPhysicsStepTime = 0;
    this.lastUpdateStepTime = 0;
    this.lastUpdatePostStepTime = 0;
    this.lastPhysicsStepDelta = 0;
    this.lastUpdateStepDelta = 0;
    this.lastUpdatePostStepDelta = 0;
	this.gcache = {};

	this.collisionGroups = {
		none : 0,
		target : 1,
		projectile : 2
	}

	//multi player
	this.networkEnabled = false;
	this.hubStarted = false;
	this.networkId = null;
	this.networkPlayers = {};
	this.hub = null;
	this.maxNetworkInterval = 20;
	this.lastReportTime = (new Date()).getTime();

    this.cameraShake = null; // { intensity, duration, remaining, lastTime }

    // Scratch objects for camTracking — allocated once, reused every frame to avoid per-frame GC
    var _ct_ncp       = new CANNON.Vec3();
    var _ct_lookPt    = new CANNON.Vec3();
    var _ct_localCam  = new THREE.Vector3();
    var _ct_lookLocal = new THREE.Vector3();

    this.triggerCameraShake = function (intensity, duration) {
        var cs = self.cameraShake;
        // Merge: keep whichever is currently stronger at this moment
        var currentAmt = cs ? cs.intensity * Math.pow(cs.remaining / cs.duration, 1.5) : 0;
        if (intensity > currentAmt) {
            self.cameraShake = { intensity: intensity, duration: duration, remaining: duration, lastTime: null };
        }
    };

    this.unsubscribeRequests = []; //holds actors which are to be dropped from stepping
    this.removeFromSimulationList = [];//holds list of actors who are to be dropped from simulation, bodies are to dropped from world simulation, and visualRefs removed
    this.removeFromWorldList = []; //hoilds list of bodies to be removed from the physics world simulation

    actors.tanks = [];


    this.jsonLoader = new THREE.JSONLoader();

    this.init = function (options) {

        //Object.keys(THREE.ShaderLib).forEach(function (key) {
        //    THREE.ShaderLib[key].fragmentShader =
        //    THREE.ShaderLib[key].fragmentShader.replace('#extension GL_EXT_frag_depth : enable', '');
        //});


        console.log('ENGINE INIT');

        var settings = this.settings = {
            stepFrequency: 60,
            quatNormalizeSkip: 2,
            quatNormalizeFast: true,
            gx: 0,
            gy: 0,
            gz: 0,
            iterations: 3,
            tolerance: 0.0001,
            k: 1e6,
            d: 3,
            scene: 0,
            paused: true,
            rendermode: "solid",
            constraints: false,
            contacts: false,  // Contact points
            cm2contact: false, // center of mass to contact points
            normals: false, // contact normals
            axes: false, // "local" frame axes
            particleSize: 0.1,
            shadows: false,
            aabbs: false,
            profiling: false,
            maxSubSteps: 3,
            chaseCamRelX: 30,
            chaseCamRelY: 0,
            chaseCamRelZ: 5,
            cameraFOV: 50,
            someValue: 3,
            shellVelocity: 1500,
            // Detonation / explosion
            detonScaleRef: 1500,
            detonLifetime: 2.8,
            fireballMaxR:  1.0,
            shockwaveMaxR: 1.0,
            shockwaveDur:  0.50,
            sparkCount:    40,
            sparkSpeed:    1.0,
            debrisHeavy:   60,
            debrisShrap:   160,
            flashPeak:     10.0,
            blastPeak:     18.0,
            shakeScale:    1.5,
            blastImpulse:  5000,
            screenFlashEnabled: true,
            showHitboxes: false,
            shellcamforward: false,
            shellcamreverse: false,
            alpha: 180,
            beta: 0,
			gamma: 80,
			initialViewConfigIndex: 2,
            aimMaxRate: 1.1,
            aimExtent: 0.8,
            aimExponent: 1.35,
        };
        // Extend settings with options
        if(typeof options == 'undefined') options = {};
        for (var key in options) {
            if (key in settings) {
                settings[key] = options[key];
            }
        }
        if (settings.stepFrequency % 60 !== 0) {
            throw new Error("stepFrequency must be a multiple of 60.");
        }
        var gui = this.gui = null;
        world = this.world = new CANNON.World();
        world.broadphase = new CANNON.NaiveBroadphase();
        //world.broadphase = new CANNON.NaiveBroadphase(world);

        world.gravity.set(0, 0, -9.8);
        world.defaultContactMaterial.friction = .9;


        //world is set up, now create viewManager
		self.viewManager = new VIEW_FUNC({ initialViewConfigIndex: options.initialViewConfigIndex, monitorEnabled: options.monitorEnabled });
        //self.world = self.view.world;
        self.scene = self.viewManager.scene;

        //now create VR controls (OLD)
        //self.lcam = self.viewManager.currentViewConfig()[0].camera;
        //self.rcam = self.viewManager.currentViewConfig()[1].camera;
        //self.lcontrols = new THREE.DeviceOrientationControls(self.viewManager.currentViewConfig()[0].camera);
        //self.rcontrols = new THREE.DeviceOrientationControls(self.viewManager.currentViewConfig()[1].camera);

        
        self.vrRig = new CATALOG.vrRig(
            {
                lcam: self.viewManager.viewConfigs[2][0].camera,
                rcam: self.viewManager.viewConfigs[2][0].camera,
                parallax : 0.01 * 4 //4 centemeters
            });


        //dat.gui
		self.gui = self.create_dat_gui(settings, self);
        // Read the newly set data to the gui
        settings.iterations = world.solver.iterations;
        settings.gx = world.gravity.x + 0.0;
        settings.gy = world.gravity.y + 0.0;
        settings.gz = world.gravity.z + 0.0;
        settings.quatNormalizeSkip = world.quatNormalizeSkip;
        settings.quatNormalizeFast = world.quatNormalizeFast;
        updategui(self.gui);

        //kick off the simulation
        mainLoop();
    }

	function mainLoop() {
        requestAnimationFrame(mainLoop);
        if (!self.settings.paused) {

            if (self.appUpdateCallback != null) self.appUpdateCallback();
            self.resetCameraOverride();
			updateMonitor();

			doUserInput();

            stepUpdateList();
			updatePhysics();
			if(self.networkEnabled) updateNetwork();
            syncBodyVisuals();
            stepPostList();
			if(self.networkEnabled) networkSync();
			syncBodyVisuals();
            self.vrRig.update();
            self.camTracking();

            // Camera shake — applied after camTracking so the base position is already set
            if (self.cameraShake) {
                var cs = self.cameraShake;
                var csNow = Date.now() / 1000;
                var csDelta = cs.lastTime ? (csNow - cs.lastTime) : 0;
                cs.lastTime = csNow;
                cs.remaining -= csDelta;
                if (cs.remaining <= 0) {
                    self.cameraShake = null;
                } else {
                    var amt = cs.intensity * Math.pow(cs.remaining / cs.duration, 1.5);
                    var activeCfg = self.viewManager.currentViewConfig();
                    for (var ci = 0; ci < activeCfg.length; ci++) {
                        var sc = activeCfg[ci].camera;
                        sc.position.x += (Math.random() - 0.5) * amt * 2;
                        sc.position.y += (Math.random() - 0.5) * amt * 2;
                        sc.position.z += (Math.random() - 0.5) * amt * 0.6;
                    }
                }
            }

            //VR OLD
            //self.lcontrols.update();
            //self.rcontrols.update();
            //self.lcam.updateProjectionMatrix(); 
            //self.rcam.updateProjectionMatrix();

            //removeActorsOnRemoveList();
            processRemoveFromSimulationList();//<-- this has to come after physics simulation - object cannot be removed inside phyics simulation event
        }
        self.viewManager.render();
	}

	function doUserInput() {
		var targetTank = actors.tanks[1];
		if (targetTank) {
			if (self.keystate.fk) {
				targetTank.KAccelerate();
			} else {
				//targetTank.simpleAccelerate(false);
			}
			if (self.keystate.bk) {
				targetTank.KDeccelerate();
			} else {
				//targetTank.deccelerate(false);
			}
			if (self.keystate.rk) {
				targetTank.KTurnRight();
			} else {
				//targetTank.turnRight(false);
			}
			if (self.keystate.lk) {
				targetTank.KTurnLeft();
			} else {
				//targetTank.turnLeft(false);
			}
			if (!self.keystate.fk && !self.keystate.bk && !self.keystate.lk && !self.keystate.rk) targetTank.coast();
		}
	}

    function updateMonitor() {
        self.viewManager.monitorData.performance = { output: 'bodies ' + self.updateList.length + ', ' + self.world.bodies.length };
        self.viewManager.monitorData.update();
    }
    function syncBodyVisuals() {
        for (var i in self.updateBodies) {
            var o = self.updateBodies[i];
            o.mesh.position.copy(o.body.position);
            o.mesh.quaternion.copy(o.body.quaternion);
            o.mesh.updateMatrixWorld();

		}
	}

	function networkSync() {
		//=====NETWORKED SYNC=====
		for (var p in self.networkPlayers) {
			var networkedPlayer = self.networkPlayers[p];
			if (networkedPlayer.cube) {
				var pr = networkedPlayer.pr;//remote p/q of remote player
				networkedPlayer.cube.position.x = pr[0].x;
				networkedPlayer.cube.position.y = pr[0].y;
				networkedPlayer.cube.position.z = pr[0].z;
				networkedPlayer.cube.quaternion.x = pr[1].x;
				networkedPlayer.cube.quaternion.y = pr[1].y;
				networkedPlayer.cube.quaternion.z = pr[1].z;
				networkedPlayer.cube.quaternion.w = pr[1].w;
			} else {
				//console.log('no cube');
			}
		}
	}



	//== NETWORKED ==

	function recomposeSimplifiedMatrix(sm) {
		var sm = sm.split('|');
		for (var i in sm) sm[i] = parseFloat(sm[i]);
		return sm;
	}

	function recomposePR(pr) {
		var parts = pr.split('|');
		var pos = { x: parseFloat(parts[0]), y: parseFloat(parts[1]), z: parseFloat(parts[2]) };
		var qat = { x: parseFloat(parts[3]), y: parseFloat(parts[4]), z: parseFloat(parts[5]), w: parseFloat(parts[6]) };
		return [pos, qat];
	}

	function updateNetwork() {

		if (self.hub && self.networkId!=null && (self.lastReportTime + self.maxNetworkInterval) <= (new Date()).getTime()) {
			var target = actors.tanks[1];
			//var worldPosition = target.bodyMeshWorldPosition();
			var encodedPR = target.bodyMeshPR();

			//self.viewManager.monitorData.something = { output: minifiedWorldMatrix };

			//console.log(minifiedWorldMatrix);
			
			//var x = Math.round(worldPosition.x * 100) / 100;
			//var y = Math.round(worldPosition.y * 100) / 100;
			//var z = Math.round(worldPosition.z * 100) / 100;
			self.hub.server.reportMyPosition(encodedPR);
			self.lastReportTime = (new Date()).getTime();
		}
	}

    function removeFromWorld(body) {
        removeFromWorldList.push(body);//todo - complete
    }

    function removeFromSimulation(actor) {
        self.removeFromSimulationList.push(actor);
    }

    function processRemoveFromSimulationList() {
        for (var i = 0; i < self.removeFromSimulationList.length; i++) {
            var actor = self.removeFromSimulationList[i];
            if (actor.body) {
                if (actor.visualRef) delete actor.visualRef;
                self.world.removeBody(actor.body);
            }
            else if (actor.bodies) {
                for (var j = 0; j < actor.bodies; j++) {
                    if (actor.bodies[j].visualRef) delete actor.bodies[j].visualRef;
                    self.world.removeBody(actor.bodies[j]);
                }
            }
            var visualRefs = actor.visualRefs();
            for (r in visualRefs) {
                this.scene.remove(visualRefs[r]);
            }
            if (self.updateList.indexOf(actor)) self.updateList.splice(self.updateList.indexOf(actor), 1);
        }

        self.removeFromSimulationList = [];
    }

    function stepUpdateList() {
        //remove any objects on updateList which have requested to unsubscribe from updates
        for (var rindex = 0; rindex < self.unsubscribeRequests.length; rindex++) {
            var index = 0;
            while (index < self.updateList.length) {
                if (self.updateList[index] === self.unsubscribeRequests[rindex]) self.updateList.splice(index, 1);
                else index++;
            }
        }
        self.unsubscribeRequests = [];

        //now step all subscribed objects
        var now = Date.now() / 1000;
        self.lastUpdateStepDelta = self.lastUpdateStepTime ? (now - self.lastUpdateStepTime) : (1 / self.settings.stepFrequestepFrequency);
        for (var i = 0; i < self.updateList.length; i++) {
            self.updateList[i].step(self.lastUpdateStepDelta);
        }
        self.lastUpdateStepTime = now;
    }

    function stepPostList() {
        var now = Date.now() / 1000;
        self.lastUpdatePostStepDelta = self.lastUpdatePostStepTime ? (now - self.lastUpdatePostStepTime) : (1 / self.settings.stepFrequestepFrequency);
        for (var i = 0; i < self.updateList.length; i++) {
            if (self.updateList[i].post) self.updateList[i].post(self.lastUpdatePostStepDelta);
        }
        self.lastUpdatePostStepTime = now;
    }

    function updatePhysics() {
        // Step (Physics) world
        var timeStep = 1 / self.settings.stepFrequency;
        var now = Date.now() / 1000;
        if (!self.lastPhysicsStepTime) {
            // last call time not saved, cant guess elapsed time. Take a simple step.
            self.world.step(timeStep);
            self.lastPhysicsStepTime = now;
            return;
        }

        self.lastPhysicsStepDelta = now - self.lastPhysicsStepTime;
        self.world.step(timeStep, self.lastPhysicsStepDelta, self.settings.maxSubSteps);
        self.lastPhysicsStepTime = now;
    }

    //should this be depricated?
    function removeBodiesOnRemoveList() {
        while (self.viewManager.bodiesToRemove.length > 0) {
            var bodyToRemove = self.viewManager.bodiesToRemove.pop();
            if (bodyToRemove.visualref) bodyToRemove.visualref = null;
            bodyToRemove = null;
        }
    }


    function reportCameraOverride(from, to) {
        self.overrideFrom.set(from.x, from.y, from.z);
        self.overrideTo.set(to.x, to.y, to.z);
        self.overrideActive = true;
    }

    function resetCameraOverride() {
        self.overrideActive = false;
    }


    function getView() {
        return viewManager;
    }

    function updategui(gui) {
        if (gui) {
            // First level
            for (var i in gui.__controllers) {
                gui.__controllers[i].updateDisplay();
            }

            // Second level
            for (var f in gui.__folders) {
                for (var i in gui.__folders[f].__controllers) {
                    gui.__folders[f].__controllers[i].updateDisplay();
                }
            }
        }
    }

    function addToUpdateBodies(object) {
        this.updateBodies.push(object);
    };

    function syncMeshWithBody(mesh, body) {
        this.updateBodies.push({ mesh: mesh, body: body });
    }

    function getUpdateBodies() {
        return this.updateBodies;
    }

    function doSomething() {
        console.log('something');
    }

    function getActors() {
        return actors;
    }

    this.tankExists = function () {
        if (actors.tanks.length > 0) return true;
    }

    //general utility
    this.loadObject = function (config) {
        var objectPath = config.path;
        var objectTexturePath = config.texture;
        var scale = config.scale;
        var position = config.position ? config.position : { x: 0, y: 0, z: 0 };
        var callback = config.callback;
        if (typeof scale === 'undefined') scale = 1;
        if (typeof objectTexturePath === 'undefined') objectTexturePath = null;

        var manager = new THREE.LoadingManager();
        manager.onProgress = function (item, loaded, total) {
            //console.log(item, loaded, total);
        };
        var texture = new THREE.Texture();
        var onProgress = function (xhr) {
            //if (xhr.lengthComputable) {
            //    var percentComplete = xhr.loaded / xhr.total * 100;
            //    console.log(Math.round(percentComplete, 2) + '% downloaded');
            //}
        };
        var onError = function (xhr) {
            alert('Error loading object via Engine.loadObject general utility. Config: ', config);
        };
        if (objectTexturePath) {
            var loader = new THREE.ImageLoader(manager);
            loader.load(objectTexturePath, function (image) {
                texture.image = image;
                texture.needsUpdate = true;
            });
        }
        // model
        var loader = new THREE.OBJLoader(manager);
        loader.load(objectPath, function (object) {
            object.traverse(function (child) {
                if (child instanceof THREE.Mesh) {
                    if (objectTexturePath) {
                        child.material.map = texture;
                    }
                }
            });

            object.position.set(position.x, position.y, position.z);
            object.scale.set(scale, scale, scale);
            if (callback) callback(object);
        }, onProgress, onError);
    }

    this.setShellCamForward = function (s) {
        self.settings.shellcamforward = s;
        if (s) {
            self.settings.shellcamreverse = false;
        }
    }

    this.setShellCamReverse = function (s) {
        self.settings.shellcamreverse = s;
        if (s) {
            self.settings.shellcamforward = false;
        }
    }

	//pretty sure this shouldn't be in 'Engine'
    this.camTracking = function () {

        if (actors.tanks.length == 0) return;

        var currentViewConfig = self.viewManager.currentViewConfig();
        self.viewManager.monitorData.viewConfig = { output: 'viewConfig id ' + self.viewManager.viewConfigIndex };

        if (self.viewManager.viewConfigIndex === 2) {
            //special 3d view - target tank 0
            //var vehicle = self.actors.tanks[1].getVehicle();
            var camright = currentViewConfig[0].camera;
            var camleft = currentViewConfig[1].camera;
            var parallaxDistance = currentViewConfig[0].parallax;
            //var carToLookAt = vehicle.chassisBody;
            //var carBody = vehicle.chassisBody;
            var height = 1.2;

            //now move camera relative to car
            //var localCamPosition = new CANNON.Vec3(2, 0, height);
            //var p = carBody.pointToWorldFrame(localCamPosition);

            camleft.position.copy(self.vrRig.track_lcam_position);
            camright.position.copy(self.vrRig.track_rcam_position);

            camleft.quaternion.copy(self.vrRig.track_lcam_quaternion);
            camright.quaternion.copy(self.vrRig.track_rcam_quaternion);
            

            //self.vrRig.vrRigObject.position.copy(lpos_tjs);
                       

            //for now, don't change orientation
            //vrRig.quaternion.copy(vehicle.quaternion);

            //camleft.position.set(p.x, p.y - parallaxDistance, p.z);
            //camright.position.set(p.x, p.y + parallaxDistance, p.z);
            //var lookAt = new CANNON.Vec3(-60, 0, height);
            //var lookPointWS = carBody.pointToWorldFrame(lookAt);

            //camleft.lookAt(lookPointWS);
            //camright.lookAt(lookPointWS);

            //VR override
            //var degToRad = 1 / (Math.PI * 2);


            //camleft.rotation.x = camright.rotation.x = self.orientation.beta * degToRad + (Math.PI / 2.0);
            //camleft.rotation.y = camright.rotation.y = self.orientation.gamma * degToRad - (Math.PI / 2.0);
            //camleft.rotation.z = camright.rotation.z = self.orientation.alpha * degToRad;
            //self.viewManager.monitorData.orientation = { output: self.orientation.beta + ', ' + self.orientation.alpha };


            //camleft.updateProjectionMatrix();
            //camright.updateProjectionMatrix();

            return;
        }
        for (var subViewIndex = 0; subViewIndex < currentViewConfig.length; subViewIndex++) {
            var viewPort = currentViewConfig[subViewIndex];
            var camera = viewPort.camera;

            //var vehicles = [ self.actors.tanks[0].getVehicle(), self.actors.tanks[1].getVehicle() ];//shouldn't be here - fix this

            var singleSubviewModeTankIndex = 0;
            var singleSubviewMode;

            //in case of currentViewConfig 3, we want to explicitly point to tank1 so we ignore the 'tank<-->subview' parity
            if (viewPort.viewConfigId == 2 || viewPort.viewConfigId == 3) {
                singleSubviewMode = true;
                singleSubviewModeTankIndex = viewPort.viewConfigId - 2;
            }

            var vehicle;

            camMode = self.settings.camMode;
            camera.fov = self.settings.cameraFOV;
            //camera.up.set(0, 0, 1);

            if (!singleSubviewMode) {
                vehicle = self.actors.tanks[subViewIndex].getVehicle();
                renderType1(vehicle);
            } else {
                vehicle = self.actors.tanks[singleSubviewModeTankIndex].getVehicle();
                renderType2b(vehicle);
            }


            function renderType1(vehicle) {
                if (ENGINE.tankExists()) {
                    carToLookAt = vehicle.chassisBody;
                }

                //now move camera relative to car
                _ct_ncp.set(self.settings.chaseCamRelX, self.settings.chaseCamRelY, self.settings.chaseCamRelZ);
                var p = carToLookAt.pointToWorldFrame(_ct_ncp);
                camera.position.set(p.x, p.y, p.z);
                _ct_lookPt.set(carToLookAt.position.x, carToLookAt.position.y, carToLookAt.position.z + 5);
                camera.lookAt(_ct_lookPt);

                var t90vref = vehicle.chassisBody.visualref;
                if (t90vref != null) {
                    var target = t90vref.children[0];
                    target = t90vref;

                    var t3js_matrix = vehicle.chassisBody.visualref.matrix;

                    var vr_P = vehicle.chassisBody.visualref.position;
                    // localToWorld modifies in place — reuse scratch vector, read result immediately
                    _ct_localCam.set(0, 0, 0);
                    var vr_WP = vehicle.chassisBody.visualref.localToWorld(_ct_localCam);

                    target.position.x = vr_WP.x;
                    target.position.y = vr_WP.y;
                    target.position.z = vr_WP.z;

                    var vr_R = vehicle.chassisBody.visualref.rotation;

                    target.quaternion.x = vehicle.chassisBody.visualref.quaternion.x;
                    target.quaternion.y = vehicle.chassisBody.visualref.quaternion.y;
                    target.quaternion.z = vehicle.chassisBody.visualref.quaternion.z;
                    target.quaternion.w = vehicle.chassisBody.visualref.quaternion.w;

                    var wheelBodies = vehicle.custom.wheelBodies;

                }
            }

            function renderType2(vehicle) {
                //#region camMode 4

                var wheelBodies = vehicle.custom.wheelBodies;
                var lp = {
                    x: 30, y: 0, z: 5
                };
                var vr;
                var wfp = vehicle.chassisBody.pointToWorldFrame(lp, vr);
                var carQat = vehicle.chassisBody.quaternion;
                var carToLookAt = vehicle.chassisBody;


                if (ENGINE.tankExists()) {
                    carToLookAt = vehicle.chassisBody;
                }
                var carBody = vehicle.chassisBody;
                var height = 2.2;

                //now move camera relative to car
                var localCamPosition = new CANNON.Vec3(-3, 0, height);
                var p = carBody.pointToWorldFrame(localCamPosition);
                camera.position.set(p.x, p.y, p.z);
                //var lookPoint = new CANNON.Vec3(carBody.position.x, carBody.position.y, carBody.position.z);
                var lookPointLocal = new CANNON.Vec3(-20, 0, height);
                var lookPointWS = carBody.pointToWorldFrame(lookPointLocal);

                camera.lookAt(lookPointWS);

                //var t90vref = vehicle.chassisBody.visualref;
                //if (t90vref != null) {
                //    var target = t90vref.children[0];
                //    target = t90vref;

                //    var t3js_matrix = vehicle.chassisBody.visualref.matrix;

                //    var vr_P = vehicle.chassisBody.visualref.position;
                //    var vr_WP = vehicle.chassisBody.visualref.localToWorld(new THREE.Vector3(0, 0, 0));

                //    target.position.x = vr_WP.x;
                //    target.position.y = vr_WP.y;
                //    target.position.z = vr_WP.z;

                //    var vr_WPLook = vehicle.chassisBody.visualref.localToWorld(new THREE.Vector3(0, 0, 100));

                //    var vr_R = vehicle.chassisBody.visualref.rotation;

                //    target.quaternion.x = vehicle.chassisBody.visualref.quaternion.x;
                //    target.quaternion.y = vehicle.chassisBody.visualref.quaternion.y;
                //    target.quaternion.z = vehicle.chassisBody.visualref.quaternion.z;
                //    target.quaternion.w = vehicle.chassisBody.visualref.quaternion.w;
                //}
            }

            function renderType2b(vehicle) {

                if (ENGINE.tankExists()) {
                    carToLookAt = vehicle.chassisBody;
                }
                var carBody = vehicle.chassisBody;
                var height = .05;

                //now move camera relative to turret
                var tm = self.actors.tanks[1].gunMesh;
                //tm.updateMatrix();
                if (tm) {
                    // Reuse scratch vectors — localToWorld modifies in place, read result before next call
                    _ct_localCam.set(-.35, 0, height);
                    var p = tm.localToWorld(_ct_localCam);
                    camera.position.set(p.x, p.y, p.z);
                    _ct_lookLocal.set(-20, 0, height);
                    var lookPointWS = tm.localToWorld(_ct_lookLocal);

                    camera.lookAt(lookPointWS);

                    var t90vref = vehicle.chassisBody.visualref;
                }


                if (self.overrideActive) {
                    // Use pre-allocated overrideFrom/overrideTo directly — no per-frame Vector3 allocation
                    var from, to;
                    if (self.settings.shellcamforward) {
                        from = self.overrideTo;
                        to   = self.overrideFrom;
                    } else if (self.settings.shellcamreverse) {
                        from = self.overrideFrom;
                        to   = self.overrideTo;
                    }
                    if (from) {
                        camera.position.copy(from);
                        camera.lookAt(to);
                    }
                }


                //if (t90vref != null) {
                //    var target = t90vref.children[0];
                //    target = t90vref;

                //    var t3js_matrix = vehicle.chassisBody.visualref.matrix;

                //    var vr_P = vehicle.chassisBody.visualref.position;
                //    var vr_WP = vehicle.chassisBody.visualref.localToWorld(new THREE.Vector3(0, 0, 0));

                //    target.position.x = vr_WP.x;
                //    target.position.y = vr_WP.y;
                //    target.position.z = vr_WP.z;

                //    var vr_WPLook = vehicle.chassisBody.visualref.localToWorld(new THREE.Vector3(0, 0, 100));

                //    var vr_R = vehicle.chassisBody.visualref.rotation;

                //    target.quaternion.x = vehicle.chassisBody.visualref.quaternion.x;
                //    target.quaternion.y = vehicle.chassisBody.visualref.quaternion.y;
                //    target.quaternion.z = vehicle.chassisBody.visualref.quaternion.z;
                //    target.quaternion.w = vehicle.chassisBody.visualref.quaternion.w;
                //}
            }

            camera.updateProjectionMatrix();
        }
    };


    function subscribeToUpdate(updateObject) {
        this.updateList.push(updateObject);
    }

    function unsubscribeToUpdate(updateObject) {
        //unsubscription is not immediate
        self.unsubscribeRequests.push(updateObject);
    }
}

ENGINE_FUNC.prototype = new CANNON.EventTarget();
ENGINE_FUNC.constructor = ENGINE_FUNC;

ENGINE_FUNC.prototype.getView = function () {
    return this.viewManager;
};

//ENGINE_FUNC.prototype.getWorld = function () {
//    return this.view.world;
//}

ENGINE_FUNC.prototype.addVisual = function (body, material) {
    var s = this.settings;
    // What geometry should be used?
    var mesh;
    if (material == undefined) {
        material = new THREE.MeshBasicMaterial({ color: 0x808080 });
    }
    if (body instanceof CANNON.Body) {
        mesh = this.shape2mesh(body, material);
    }
    if (mesh) {
        // Add body
        //this.bodies.push(body);
        //this.visuals.push(mesh);
        body.visualref = mesh;
        //body.visualref.visualId = this.bodies.length - 1;

        //mesh.useQuaternion = true;
        scene.add(mesh);

        this.updateBodies.push({ body: body, mesh: mesh });
    }
};

//ENGINE_FUNC.prototype.addVisuals = function (bodies) {
//    for (var i = 0; i < bodies.length; i++) {
//        this.addVisual(bodies[i]);
//    }
//};

//ENGINE_FUNC.prototype.removeVisual = function (body) {
//    if (body.visualref) {
//        var bodies = this.bodies,
//            visuals = this.visuals,
//            old_b = [],
//            old_v = [],
//            n = bodies.length;

//        for (var i = 0; i < n; i++) {
//            old_b.unshift(bodies.pop());
//            old_v.unshift(visuals.pop());
//        }

//        var id = body.visualref.visualId;
//        for (var j = 0; j < old_b.length; j++) {
//            if (j !== id) {
//                var i = j > id ? j - 1 : j;
//                bodies[i] = old_b[j];
//                visuals[i] = old_v[j];
//                bodies[i].visualref = old_b[j].visualref;
//                bodies[i].visualref.visualId = i;
//            }
//        }
//        body.visualref.visualId = null;
//        this.scene.remove(body.visualref);
//        body.visualref = null;
//    }
//};

//ENGINE_FUNC.prototype.removeAllVisuals = function () {
//    while (this.bodies.length) {
//        this.removeVisual(this.bodies[0]);
//    }
//};

ENGINE_FUNC.prototype.shape2mesh = function (body, material) {
    var obj = new THREE.Object3D();

    for (var l = 0; l < body.shapes.length; l++) {
        var shape = body.shapes[l];

        var mesh;

        switch (shape.type) {

            case CANNON.Shape.types.SPHERE:
                var sphere_geometry = new THREE.SphereGeometry(shape.radius, 8, 8);
                mesh = new THREE.Mesh(sphere_geometry, material);
                break;

            case CANNON.Shape.types.PARTICLE:
                mesh = new THREE.Mesh(this.particleGeo, this.particleMaterial);
                var s = this.settings;
                mesh.scale.set(s.particleSize, s.particleSize, s.particleSize);
                break;

            case CANNON.Shape.types.PLANE:
                var geometry = new THREE.PlaneGeometry(10, 10, 4, 4);
                mesh = new THREE.Object3D();
                var submesh = new THREE.Object3D();
                var ground = new THREE.Mesh(geometry, material);
                ground.scale.set(100, 100, 100);
                submesh.add(ground);

                ground.castShadow = true;
                ground.receiveShadow = true;

                mesh.add(submesh);
                break;

            case CANNON.Shape.types.BOX:
                var box_geometry = new THREE.BoxGeometry(shape.halfExtents.x * 2,
															shape.halfExtents.y * 2,
															shape.halfExtents.z * 2);
                mesh = new THREE.Mesh(box_geometry, material);
                break;

            case CANNON.Shape.types.CONVEXPOLYHEDRON:
                var geo = new THREE.Geometry();

                // Add vertices
                for (var i = 0; i < shape.vertices.length; i++) {
                    var v = shape.vertices[i];
                    geo.vertices.push(new THREE.Vector3(v.x, v.y, v.z));
                }

                for (var i = 0; i < shape.faces.length; i++) {
                    var face = shape.faces[i];

                    // add triangles
                    var a = face[0];
                    for (var j = 1; j < face.length - 1; j++) {
                        var b = face[j];
                        var c = face[j + 1];
                        geo.faces.push(new THREE.Face3(a, b, c));
                    }
                }
                geo.computeBoundingSphere();
                geo.computeFaceNormals();
                mesh = new THREE.Mesh(geo, material);
                break;

            case CANNON.Shape.types.HEIGHTFIELD:
                var geometry = new THREE.Geometry();

                var v0 = new CANNON.Vec3();
                var v1 = new CANNON.Vec3();
                var v2 = new CANNON.Vec3();
                for (var xi = 0; xi < shape.data.length - 1; xi++) {
                    for (var yi = 0; yi < shape.data[xi].length - 1; yi++) {
                        for (var k = 0; k < 2; k++) {
                            shape.getConvexTrianglePillar(xi, yi, k === 0);
                            v0.copy(shape.pillarConvex.vertices[0]);
                            v1.copy(shape.pillarConvex.vertices[1]);
                            v2.copy(shape.pillarConvex.vertices[2]);
                            v0.vadd(shape.pillarOffset, v0);
                            v1.vadd(shape.pillarOffset, v1);
                            v2.vadd(shape.pillarOffset, v2);
                            geometry.vertices.push(
								new THREE.Vector3(v0.x, v0.y, v0.z),
								new THREE.Vector3(v1.x, v1.y, v1.z),
								new THREE.Vector3(v2.x, v2.y, v2.z)
							);
                            var i = geometry.vertices.length - 3;
                            geometry.faces.push(new THREE.Face3(i, i + 1, i + 2));
                            //else geometry.faces.push(new THREE.Face3(i + 2, i + 1, i));
                        }
                    }
                }
                geometry.computeBoundingSphere();
                //geometry.computeVertexNormals();
                geometry.computeFaceNormals();
                mesh = new THREE.Mesh(geometry, material);
                break;

            case CANNON.Shape.types.TRIMESH:
                var geometry = new THREE.Geometry();

                var v0 = new CANNON.Vec3();
                var v1 = new CANNON.Vec3();
                var v2 = new CANNON.Vec3();
                for (var i = 0; i < shape.indices.length / 3; i++) {
                    shape.getTriangleVertices(i, v0, v1, v2);
                    geometry.vertices.push(
						new THREE.Vector3(v0.x, v0.y, v0.z),
						new THREE.Vector3(v1.x, v1.y, v1.z),
						new THREE.Vector3(v2.x, v2.y, v2.z)
					);
                    var j = geometry.vertices.length - 3;
                    geometry.faces.push(new THREE.Face3(j, j + 1, j + 2));
                }
                geometry.computeBoundingSphere();
                geometry.computeFaceNormals();
                mesh = new THREE.Mesh(geometry, material);
                break;

            default:
                throw "Visual type not recognized: " + shape.type;
        }

        mesh.receiveShadow = true;
        mesh.castShadow = true;
        if (mesh.children) {
            for (var i = 0; i < mesh.children.length; i++) {
                mesh.children[i].castShadow = true;
                mesh.children[i].receiveShadow = true;
                if (mesh.children[i]) {
                    for (var j = 0; j < mesh.children[i].length; j++) {
                        mesh.children[i].children[j].castShadow = true;
                        mesh.children[i].children[j].receiveShadow = true;
                    }
                }
            }
        }

        var o = body.shapeOffsets[l];
        var q = body.shapeOrientations[l];
        mesh.position.set(o.x, o.y, o.z);
        mesh.quaternion.set(q.x, q.y, q.z, q.w);

        obj.add(mesh);
    }

    return obj;
};
