
//_r = {};
var app;

(function () {
	app = function () {
		//var demo = new CANNON.Demo();

		//CENTRAL GAME CONFIGURATION===========
		var config = {
			initialViewConfigIndex: 3,
			useLocalGamepad: true,
			monitorEnabled: true,
			runNetworkGame: false
		}

		var engine = ENGINE = new ENGINE_FUNC();
		engine.monitorEnabled = config.monitorEnabled;

		var terrainModeType = { gridMode: 0, terrainMode: 1 };
		var terrainMode = terrainModeType.terrainMode;
		var params = getQueryParams(document.location.search);
		if (params.mode && params.mode == 'grid') {
			terrainMode = terrainModeType.gridMode;
		}
		if (params.gamepad && params.gamepad == 'no') {
			config.useLocalGamepad = false;
		}

		if (params.network) {
			config.runNetworkGame = true;
		}

		ENGINE.init({
			initialViewConfigIndex: config.initialViewConfigIndex, //viewIndex from View class which handles scene creation and 3js 'port' configuration
			monitorEnabled: config.monitorEnabled
		});

		var monitor = ENGINE.viewManager.monitorData;

		var browser = ENGINE.viewManager.browser;

		var gamePadState = {
			camIndexChangePushed: false,
			firePushed: false
		};

		//WIRE UP TURRET/MOUSE EVENT HANDLER
		//browser.document.addEventListener('mousemove', onDocumentMouseMove);

		//VR support (google cardboard, phone gyro sensor)
		var orientation = { alpha: 0, beta: 0, gamma: 0 };
		engine.orientation = orientation;
		engine.viewManager.orientation = orientation;

		var mass = 1500;
		var vehicle;
		var t90 = null;
		var simBodies = [];

		var RED_MATERIAL = new THREE.MeshPhongMaterial({ color: 0xff1022 });

		var world = ENGINE.world;

		var groundMaterial = new CANNON.Material("groundMaterial");

		var wheelMaterial = new CANNON.Material("wheelMaterial");
		var wheelGroundContactMaterial = window.wheelGroundContactMaterial = new CANNON.ContactMaterial(wheelMaterial, groundMaterial, {
			friction: 0.3,
			restitution: 0,
			contactEquationStiffness: 1000
		});

		world.defaultContactMaterial.contactEquationStiffness = 5e6;
		world.defaultContactMaterial.contactEquationRelaxation = 3;

		world.solver.tolerance = 0;

		// We must add the contact materials to the world
		world.addContactMaterial(wheelGroundContactMaterial);

		var jengaMaterial = new CANNON.Material("jengaMaterial");


		ENGINE.materials.common = jengaMaterial;
		ENGINE.materials.groundMaterial = groundMaterial;
		// The ContactMaterial defines what happens when two materials meet.
		// In this case we want friction coefficient = 0.0 when the slippery material touches ground.
		var jenga_ground = new CANNON.ContactMaterial(groundMaterial, jengaMaterial, {
			friction: .9,
			restitution: 0.3,
			contactEquationStiffness: 1e8,
			contactEquationRelaxation: 3
		});
		world.addContactMaterial(jenga_ground);

		var jenga_jenga = new CANNON.ContactMaterial(jengaMaterial, jengaMaterial, {
			friction: 0.999,
			restitution: 0.1,
			contactEquationStiffness: 5e6,
			contactEquationRelaxation: 1,
			contactEquationRegularizationTime: 0
		});
		world.addContactMaterial(jenga_jenga);

		//_builder.createSunSphere(world);

		var tank0, tank1, approximateRingCenter;

		tank0 = new CATALOG['createT90']({ world: world, scene: scene, startPosition: { x: 100, y: 10, z: 60 }, spotlightColor: 0xb02222 });
		if (terrainMode == terrainModeType.terrainMode) {
			tank1 = new CATALOG['T90c']({ world: world, scene: scene, startPosition: { x: 794.568, y: 1639.353, z: 200 }, spotlightColor: 0x2222bf });
			var approximateRingCenter = { x: 1465.1538831234554, y: 1634.3982797433646, z: 161.27127450980402 }
			for (var i = -100; i < 200; i += 30) {
				var tank = new CATALOG.createT90({ world: world, scene: scene, startPosition: { x: 794 - i, y: 1639 + i, z: 200 }, spotlightColor: 0xb02222 });
			}
		} else {
			//this one for mobile vr grid/plane
			tank1 = new CATALOG['T90c']({
				world: world,
				scene: scene,
				startPosition: { x: 150, y: -30, z: 5 },
				spotlightColor: 0x2222bf,
				callback: function () {
					tank1.turretMesh.add(engine.vrRig.vrRigObject);
				}
			});
		}
		engine.vrRig.vrRigObject.position.set(.3, 0, 1.0);

		//var jengaTowers = CATALOG['jengaTower'](world, { x: 10, y: 10, z: 0 });

		//ball with kids image
		_builder.createBall(groundMaterial, jengaMaterial);

		//texture balls
		var tball = new CATALOG.textureBall();

		var tbrad = 50;
		var tbdist = tbrad * 2.5;
		var tbwc = 4;
		var tblc = 1;
		for (var ii = 0; ii < tbwc; ii++) {
			for (var jj = 0; jj < tblc; jj++) {
				if (terrainMode == terrainModeType.terrainMode) {
					new CATALOG.textureBall({ position: (new THREE.Vector3(approximateRingCenter.x + tbdist * ii, approximateRingCenter.y + tbdist * jj, approximateRingCenter.z + 30)), radius: tbrad });
				} else {
					new CATALOG.textureBall({ position: (new THREE.Vector3(100 + tbdist * ii, 250 + tbdist * jj, 98)), radius: tbrad });
				}
			}
		}

		_builder.createSign();

		_builder.addBuildings();

		_builder.gridFromTexture();

		//PLANE GROUND
		var ground;

		if (true || terrainMode == terrainModeType.gridMode) {
			ground = new CANNON.Body({
				mass: 0, material: groundMaterial
			});
			ground.position.z = -2;
			var groundShape = new CANNON.Plane();
			ground.addShape(groundShape);
			world.addBody(ground);
		}

		if (terrainMode == terrainModeType.terrainMode) {
			var terrain = new CATALOG.terrain(function () {
				ENGINE.settings.paused = false;
			});//terrain adds itself to the world
			//console.log('TERRAIN', terrain);
		}


		var sky = new CATALOG['skyEffect']({ lenseFlareEnabled: true });
		setInterval(function () {
			sky.effectController.inclination = sky.effectController.inclination - .000001;//day night cycle
			sky.guiChanged();
		}, 10);

		//new CATALOG.simpleStarField(ENGINE);


		//new CATALOG['starSky']();

		//setTimeout(function () {
		//	new CATALOG.geometryStarField(ENGINE);
		//}, 5000);

		if (false) {
			var hl = 0;
			var hh = 0;

			var matrix = [];
			var sizeX = 50,
				sizeY = 50;
			for (var i = 0; i < sizeX; i++) {
				matrix.push([]);
				for (var j = 0; j < sizeY; j++) {
					var height = Math.sin((i / sizeX) * Math.PI * 4) * 33.2 + Math.cos((i / sizeY) * Math.PI * 5) * 33.2;
					if (height < hl) hl = height;
					if (height > hh) hh = height;
					//console.log(height);
					if (i === 0 || i === sizeX - 1 || j === 0 || j === sizeY - 1)
						height = 28;
					matrix[i].push(height);
				}
			}

			// Create the heightfield
			var hfShape = new CANNON.Heightfield(matrix, {
				elementSize: 200
				//,minValue: hl,maxValue: hh
			});
			hfShape.updateMinValue();
			hfShape.updateMaxValue();

			var hfBody = new CANNON.Body({ mass: 0 });
			hfBody.addShape(hfShape);

			//hfBody.position.set(-sizeX * hfShape.elementSize / 2, -20, -6);
			hfBody.position.set(-1130, -1130, -6);


			var groundTexture = THREE.ImageUtils.loadTexture('./textures/wood01.png');
			groundTexture.wrapS = THREE.RepeatWrapping;
			groundTexture.wrapT = THREE.RepeatWrapping;
			groundTexture.anisotropy = 16;
			groundTexture.repeat.set(2, 2);

			var groundMaterial = new THREE.MeshPhongMaterial({
				ambient: 0x000000,
				color: 0x808080,
				shininess: 1,
				shading: THREE.FlatShading,
				//map: groundTexture,
				//side: THREE.DoubleSide,
				//renderMode: 'wireframe'
			});
			//groundMaterial = new THREE.MeshLambertMaterial({ color: 0x555555, wireframe: false, shading: THREE.FlatShading, side: THREE.DoubleSide, map: groundTexture });

			groundMaterial = new THREE.MeshLambertMaterial({ color: 0x555555, emmisive: 0xffffff, wireframe: true, wireframeLineWidth: 2, shading: THREE.FlatShading, side: THREE.DoubleSide });

			var m2 = new THREE.MeshLambertMaterial({ color: 0x777777, side: THREE.DoubleSide });

			var m3 = new THREE.MeshLambertMaterial({ color: 0xffffff, emmisive: 0xffffff });

			world.addBody(hfBody);
			groundMaterial.needsUpdate = true;

			var offsetOverride = new THREE.Vector3(-1130, -1130, -6);
			var hfMesh = CATALOG.generateMeshForHeightFieldShape(hfBody, groundMaterial, true, offsetOverride);
			scene.add(hfMesh);

			engine.addVisual(hfBody, m2);
			hfBody.visualref.position.z = -7;
			console.log('hfBody', hfBody);

		}

		//engine.addVisual(hfBody);


		browser.document.onkeydown = handler;
		browser.document.onkeyup = handler;

		var maxSteerVal = 0.5;
		var maxForce = 10000;
		var brakeForce = 1000000;

		//signalR  NETWORK GAME (OR IS IT REMOTE GAMEPAD CONTROL?) ============================================
		var buttons = [];
		var axes = [];
		for (var i = 0; i < 16; i++) buttons[i] = false;
		for (var i = 0; i < 4; i++) axes[i] = 0.0;

		// Hub proxy is only available when served through the ASP.NET backend.
		// Guard every hub reference so the game runs locally without SignalR.
		var hub = (typeof $.connection !== 'undefined' && $.connection.controlhub) || null;

		engine.hub = hub;

		if (hub) {
			hub.client.message = function (m) {
				console.log(m);
			}

			hub.client.gamePadUpdate = function (e) {
				//console.log(e);
				var values = e.split('|');
				var buttonValues = values[0];
				for (var i = 0; i < 16; i++) buttons[i] = buttonValues.substr(i, 1) == '1' ? true : false;
				axes[0] = values[1] / 1e12;
				axes[1] = values[2] / 1e12;
				axes[2] = values[3] / 1e12;
				axes[3] = values[4] / 1e12;
			}

			hub.client.setNetworkId = function (id, existingPlayers) {
				console.log("Got my Id - ", id, existingPlayers);
				for (var i in existingPlayers) {
					var player = existingPlayers[i];
					var b = _builder.loadT90Callback(function (o) {
						engine.scene.add(o);
						engine.networkPlayers['p' + player.networkId].cube = o;
					});

					engine.networkPlayers['p' + player.networkId] = { name: player.userName, pr: [{ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 0, w: 1 }], cube: b };
				}
				engine.networkId = id;
			}

			hub.client.purgeReport = function (r) {
				console.log('PURGE REPORT');
				var all = r.split(';');
				for (var i in all) {
					console.log(all[i]);
				}
			}
		}

		// ========== HUD =============
		var skull_seq = 0;
		var hand_seq = 0;
		this.skullOn = false;
		setInterval(function () {
			skull_seq++;
			if (skull_seq % 3 == 0) $("#svg_skull").attr('fill', '#f00');
			else $("#svg_skull").attr('fill', '#000');
			$("#svg_hand").css('display', 'none');
		}, 250);
		this.handOn = false;

		setTimeout(function () {
			$("#hudGroup").css('transform', 'scale(.7,.7)');
			$("#hud").css('display', 'inline-block');
			$(".purgeButton").click(function () {
				console.log('attempting purge');
				if (hub) hub.server.purge();
			});
		}, 500);//why does this need a timeout?


		if (hub) {
			hub.client.spawnShell = function () {
				var networkedShell = new CATALOG.shell(arguments);
				console.log("SPAWN SHELL ", id, x, y, z, vx, vy, vz, qx, qy, qz, qw);
			}
		}


		//setInterval(function () {
		//	self.handOn = !self.handOn;
		//	if (self.handOn) hand.css('display', 'inline-block');
		//	else hand.css('display','none');
		//}, 333);


		//function fmo_temp(v) {
		//	var v2 = parseInt(v) + '';
		//	while (v2.length < 4) v2 += ' ';
		//	return v2 + ',';
		//}
		//function smo_temp(matrix) {
		//	var mo = '';
		//	mo += fmo_temp(matrix[3]);
		//	mo += fmo_temp(matrix[7]);
		//	mo += fmo_temp(matrix[11]);
		//	mo += fmo_temp(matrix[12]);
		//	mo += fmo_temp(matrix[13]);
		//	mo += fmo_temp(matrix[14]);
		//	return mo;
		//}

		if (hub) {
			hub.client.playerUpdate = function (id, m) {
				//console.log('player update ', id, x, y, z);
				var player = engine.networkPlayers['p' + id];
				if (!player) {
					var b = _builder.loadT90Callback(function (o) {
						engine.scene.add(o);
						engine.networkPlayers['p' + player.networkId].cube = o;
					});
					player = { name: 'unknown', pr: [{ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 0, w: 1 }], cube: b };
					engine.networkPlayers['p' + id] = player;
				}
				//var recomposedMatrix = engine.recomposeSimplifiedMatrix(m);
				var pr = engine.recomposePR(m);
				//ENGINE.viewManager.monitorData.m = { output: smo_temp(recomposedMatrix) };
				player.pr = pr;
			}

			hub.client.playerJoined = function (id, name) {
				console.log('Player Joined ', id, name);
				var b = _builder.loadT90Callback(function (o) {
					engine.scene.add(o);
					engine.networkPlayers['p' + id].cube = o;
				});
				console.log(b);
				engine.networkPlayers['p' + id] = { name: name, pr: [{ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 0, w: 1 }], cube: b };
			}

			$.connection.hub.start().done(function () {
				hubStarted = true;
				var name = 'fred';
				if (config.runNetworkGame) hub.server.registerMe(name);
				console.log('HUB STARTED');
			});
		}

				
		function gamepadHandler() {
			//b7 right trigger
			//b5 right bumper
			//b4 left bumper
			//b6 left trigger
			//b0 A
			//b1 B
			//b2 X
			//b3 Y
			//b10 left joy push
			//b11 right joy push
			//b12 D up
			//b13 D down
			//b14 D left
			//b15 D right
			//b8 (back)
			//b9 (start)


			if (config.useLocalGamepad) {
				var gp = navigator.getGamepads();

				var targetGamePadIndex = 0;
				if (gp && gp.length > 0 && gp[targetGamePadIndex]) {

					//var ss = '';
					//for (var qi = 0; qi < gp[0].buttons.length; qi++) {
					//	ss += ' ' + (gp[0].buttons[qi].pressed ? '#' : '.') + ' ';
					//}
					//ENGINE.viewManager.monitorData.bp = { output: ss };

					//game control
					if (gamePadState.camIndexChangePushed) {
						if (!gp[targetGamePadIndex].buttons[3].pressed) {
							setTimeout(function () {
								//doesn't seem to work every time, so lets put it in a timeout as an experiement
								console.log('CHANGING VIEW CONFIG INDEX');
								ENGINE.viewManager.nextViewConfigIndex();
							}, 100);
							gamePadState.camIndexChangePushed = false;
						}
					} else {
						if (gp[targetGamePadIndex].buttons[3].pressed) {
							gamePadState.camIndexChangePushed = true;
						}
					}

					tank1.turretSuperFineControlMode = gp[targetGamePadIndex].buttons[4].pressed;

					tank1.fireCannon(!gp[targetGamePadIndex].buttons[5].pressed);

					var tolerence = 1e7;
					var tol2 = 10;

					//steering and turret
					var aimDz = 0.12; // null zone
					var aimExt = engine.settings.aimExtent;
					var aimExp = engine.settings.aimExponent;
					var th = gp[targetGamePadIndex].axes[2];
					var thv = 0;
					if (Math.abs(th) > aimDz) {
						var thN = Math.min((Math.abs(th) - aimDz) / (aimExt - aimDz), 1.0);
						thv = Math.sign(th) * Math.pow(thN, aimExp) * engine.settings.aimMaxRate;
					}

					if (tank1.turretSuperFineControlMode) thv *= .033;

					engine.viewManager.monitorData.ts = { s: 'turret ', thv };
					tank1.requestTurretRotation(thv);


					var te = gp[targetGamePadIndex].axes[3];
					var tev = 0;
					if (Math.abs(te) > aimDz) {
						var teN = Math.min((Math.abs(te) - aimDz) / (aimExt - aimDz), 1.0);
						tev = Math.sign(te) * Math.pow(teN, aimExp) * engine.settings.aimMaxRate;
					}
					tank1.requestGunElevation(tev);


					var ta = gp[targetGamePadIndex].axes[1];

					ta = Math.floor(ta * tolerence) / tolerence;
					tank1.accelerateIncrement(-ta / 10);

					var tt = gp[targetGamePadIndex].axes[0];
					tt = Math.floor(tt * tolerence) / tolerence;
					tank1.turnIncrement(-(tt / 2));

					var tr = gp[targetGamePadIndex].buttons[11];
					if (tr.pressed == true) tank1.recenterTurret();
				}
			} else if (false) {
				//game control 0 remoted from signalR
				if (gamePadState.camIndexChangePushed) {
					if (!buttons[3]) {
						setTimeout(function () {
							//doesn't seem to work every time, so lets put it in a timeout as an experiement
							console.log('CHANGING VIEW CONFIG INDEX');
							ENGINE.viewManager.nextViewConfigIndex();
						}, 100);
						gamePadState.camIndexChangePushed = false;
					}
				} else {
					if (buttons[3]) {
						gamePadState.camIndexChangePushed = true;
					}
				}

				tank1.fireCannon(!buttons[5]);

				//steering and turret
				var tolerence = 1e7;
				var th = axes[2];
				tank1.requestTurretRotation(th);
				var te = axes[3];
				tank1.requestGunElevation(te / 2);
				var ta = axes[1];
				ta = Math.floor(ta * tolerence) / tolerence;
				tank1.accelerateIncrement(-ta / 10);
				var tt = axes[0];
				tt = Math.floor(tt * tolerence) / tolerence;
				tank1.turnIncrement(-(tt / 2));

			}

		}

		engine.appUpdateCallback = gamepadHandler;

		function handler(event) {
			//console.log(event.keyCode);
			var up = (event.type == 'keyup');

			if (!up && event.type !== 'keydown') {
				return;
			}

			if (ENGINE.tankExists) {
				if (!tank0) return;

				console.log('key ', event.keyCode);
				switch (event.keyCode) {
					case 187: //switch view index
						if (up) ENGINE.viewManager.nextViewConfigIndex();
						break;

					case 192: //switch cam index
						ENGINE.viewManager.nextCamIndex();
						break;

					case 73: // forward
						console.log('forward');
						tank0.accelerate(up);
						break;

					case 75: // backward
						tank0.deccelerate(up);
						break;

					case 66: // b
						//breaks
						console.log('add light');
						var light = new THREE.PointLight(0xffffff, 1.5, 100, 1);
						//light.color.setHSL(h, s, l);
						light.position.set(20, 20, 20);
						scene.add(light);

						//var al = new THREE.SpotLight(0x333333, 1);
						//al.position.set(20, 30, 20);
						//scene.add(al);


						//var tg = new THREE.TextGeometry("Hello World", {
						//    size: 10,
						//    height: 4,
						//    curveSegments: 12,
						//    //font: "helvetiker",
						//    //weight: "normal",
						//    bevelEnabled: false,
						//    bevelThickness: 1,
						//    bevelSize: 0.5
						//});
						var tg = new THREE.SphereGeometry(50, 32, 32);
						var m3 = new THREE.MeshLambertMaterial({
							emmisive: 0x000000,
							color: 0xffffff
						});
						var m2 = new THREE.MeshPhongMaterial({ color: 0xdddddd, specular: 0xffffff, shininess: 30, shading: THREE.FlatShading });
						var tmesh = new THREE.Mesh(tg, m2);
						tmesh.position.set(30, 20, 20);
						scene.add(tmesh);
						break;

					case 76: // right
						tank0.turnRight(up);
						break;

					case 74: // left
						tank0.turnLeft(up);
						break;
					case 191: //fire
						tank0.fireCannon(up);
						break;




					case 87: // forward
						ENGINE.keystate.fk = !up;
						//tank1.accelerate(up);
						break;

					case 83: // backward
						ENGINE.keystate.bk = !up
						//tank1.deccelerate(up);
						break;

					case 66: // b
						//breaks
						break;

					case 68: // right
						ENGINE.keystate.rk = !up;
						//tank1.turnRight(up);
						break;

					case 65: // left
						ENGINE.keystate.lk = !up;
						//tank1.turnLeft(up);
						break;
					case 67: //fire
						tank1.fireCannon(up);
						break;
				}
			}
		}



		function onDocumentMouseMove(event) {

			mouseX = (event.clientX - browser.window.halfwidth);
			mouseY = (event.clientY - browser.window.halfheight);
			monitor.mousetrack.mouseX = mouseX;
			monitor.mousetrack.mouseY = mouseY;
			monitor.update();

			var turretNormalizedRotation = mouseX / browser.window.halfwidth;
			var turretAngle = turretNormalizedRotation * Math.PI / 2.0;
			tank1.requestTurretRotation(turretAngle);

			var gunNormalizedElevation = mouseY / browser.window.halfheight;
			var gunElevation = gunNormalizedElevation * Math.PI / 2.0;
			tank1.requestGunElevation(gunElevation);

			//if (typeof(__c) == 'undefined') { __c = 0; }
			//__c++;
			//if ((__c % 50) == 0) {
			//    console.log(event);
			//};
		}

		function getQueryParams(qs) {
			qs = qs.split('+').join(' ');

			var params = {},
				tokens,
				re = /[?&]?([^=]+)=([^&]*)/g;

			while (tokens = re.exec(qs)) {
				params[decodeURIComponent(tokens[1])] = decodeURIComponent(tokens[2]);
			}

			return params;
		}
	}

	app();

})(app);

