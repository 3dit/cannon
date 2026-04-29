VIEW_FUNC = function (options) {
    var self = this;
    this.scene;
    this.cameras = [];
    this.viewConfigs = [];
    this.masterCamIndex = 0;
    this.viewConfigIndex = 0;
    this.render = render;
    this.browser = {};
	this.updateMonitor = updateMonitor;
	this.initialViewConfigIndex = 0;
	this.monitorEnabled = false;

	for (var o in options) {
		this[o] = options[o];
	}

	console.log("MONITOR ENABLED ", self.monitorEnabled);

    var bodies = this.bodies = [];
    var visuals = this.visuals = [];
    var special = false;
    var firecannon = false;
    var updateList = this.udpateList = [];
    var windowWidth = window.innerWidth;
    var windowHeight = window.innerHeight;

    var three_contactpoint_geo = new THREE.SphereGeometry(0.1, 6, 6);
    var particleGeo = this.particleGeo = new THREE.SphereGeometry(1, 16, 8);

    // Material
    var materialColor = 0xdddddd;
    var solidMaterial = new THREE.MeshLambertMaterial({ color: materialColor });
    //THREE.ColorUtils.adjustHSV( solidMaterial.color, 0, 0, 0.9 );
    var wireframeMaterial = new THREE.MeshLambertMaterial({ color: 0xffffff, wireframe: true });
    this.currentMaterial = solidMaterial;
    var contactDotMaterial = new THREE.MeshLambertMaterial({ color: 0xff0000 });
    var particleMaterial = this.particleMaterial = new THREE.MeshLambertMaterial({ color: 0xff0000 });

    this.monitor;
    this.monitorData = {};

    var light, ambient, stats, info;

    function makeSureNotZero(vec) {
        if (vec.x === 0.0) {
            vec.x = 1e-6;
        }
        if (vec.y === 0.0) {
            vec.y = 1e-6;
        }
        if (vec.z === 0.0) {
            vec.z = 1e-6;
        }
    }

    if (!Detector.webgl) {
        Detector.addGetWebGLMessage();
    }

    var SHADOW_MAP_WIDTH = 512;
    var SHADOW_MAP_HEIGHT = 512;
    var MARGIN = 0;
    var SCREEN_WIDTH = window.innerWidth;
    var SCREEN_HEIGHT = window.innerHeight - 2 * MARGIN;
    var camera, controls, renderer;
    var container;
    var NEAR = 1, FAR = 2000000;
    var sceneHUD, cameraOrtho, hudMaterial;

    var mouseX = 0, mouseY = 0;

    var windowHalfX = window.innerWidth / 2;
    var windowHalfY = window.innerHeight / 2;

    this.browser.window = {};
    this.browser.window.width = SCREEN_WIDTH;
    this.browser.window.height = SCREEN_HEIGHT;
    this.browser.window.halfwidth = windowHalfX;
    this.browser.window.halfheight = windowHalfY;
    this.browser.document = document;

    init();

    function init() {

        scene = self.scene = new THREE.Scene();

        self.document = document;
        container = document.createElement('div');
		document.body.appendChild(container);

        var viewConfigLeftRight = [
            { left: 0.5, bottom: 0.0, width: 0.5, height: 1.0, up: [0, 0, 1], fov: 50 },
            { left: 0, bottom: 0.0, width: 0.5, height: 1.0, up: [0, 0, 1], fov: 50 }
        ];

        var viewConfigTopBottom = [
            { left: 0, bottom: 0.5, width: 1.0, height: 0.5, up: [0, 0, 1], fov: 60 },
            { left: 0, bottom: 0, width: 1.0, height: 0.5, up: [0, 0, 1], fov: 60 },
        ];

        //set/compute specific values for Mad Science 3d viewing box
        var ms3d_width = 0.140;
        var ms3d_parallax = .18;
        var ms3d_offsetPixels = 1;
        var ms3d_viewportWidth = (ms3d_width * SCREEN_WIDTH);
        var ms3d_leftPixels = (SCREEN_WIDTH / 2.0) - (ms3d_viewportWidth + ms3d_offsetPixels);
        var ms3d_left = ms3d_leftPixels / SCREEN_WIDTH;

        //for kids box viewer
        //var viewConfig3d = [
        //    { left: 0.50, bottom: 0.4, width: ms3d_width, height: 0.25, up: [0, 0, 1], fov: 50, parallax: ms3d_parallax },
        //    { left: ms3d_left, bottom: 0.4, width: ms3d_width, height: 0.25, up: [0, 0, 1], fov: 50, parallax: ms3d_parallax },
        //];

        //for google viewer
        ms3d_parallax = .18;
        var viewConfig3d = [
            { left: 0.0, bottom: 0.0, width: 0.5, height: 1.0, up: [0, 0, 1], fov: 50, parallax: ms3d_parallax },
            { left: 0.5, bottom: 0.0, width: 0.5, height: 1.0, up: [0, 0, 1], fov: 50, parallax: ms3d_parallax },
        ];

        var viewConfigTank0 = [
            { left: 0, bottom: 0, width: 1.0, height: 1.0, up: [0, 0, 1], fov: 50 }
        ];

        var viewConfigTank1 = [
            { left: 0, bottom: 0, width: 1.0, height: 1.0, up: [0, 0, 1], fov: 50 }
        ];

        self.viewConfigs = [];
        self.viewConfigs.push(viewConfigLeftRight);
        self.viewConfigs.push(viewConfigTopBottom);
        self.viewConfigs.push(viewConfig3d);
        self.viewConfigs.push(viewConfigTank0);
        self.viewConfigs.push(viewConfigTank1);

        for (var id = 0; id < self.viewConfigs.length; id++) {
            //self.viewConfigs[id].id = id;
            for (var viewPortIndex = 0; viewPortIndex < self.viewConfigs[id].length; viewPortIndex++) {
                self.viewConfigs[id][viewPortIndex].camera = new THREE.PerspectiveCamera(50, SCREEN_WIDTH / SCREEN_HEIGHT, NEAR, FAR);
                //scene.add(self.viewConfigs[id][viewPortIndex].camera);
                self.viewConfigs[id][viewPortIndex].viewConfigId = id;
            }
        }

        //INITIAL VIEW INDEX
        self.viewConfigIndex = self.initialViewConfigIndex;

        initCameras();

        // SCENE
        scene.fog = new THREE.Fog(0x222222, 1000, FAR);

        // LIGHTS
        ambient = new THREE.AmbientLight(0x333333);
        scene.add(ambient);

        light = new THREE.SpotLight(0xffffff);
        light.position.set(30, 30, 40);
        light.target.position.set(0, 0, 0);
        light.castShadow = true;

        light.shadowCameraNear = NEAR;
        light.shadowCameraFar = FAR;
        light.shadowCameraFov = 30;

        light.shadowMapBias = 0.0039;
        light.shadowMapDarkness = 0.5;
        light.shadowMapWidth = SHADOW_MAP_WIDTH;
        light.shadowMapHeight = SHADOW_MAP_HEIGHT;

        scene.add(light);
        //scene.add(camera);


        // RENDERER
        renderer = new THREE.WebGLRenderer({
            clearColor: 0x000000, clearAlpha: 1, antialias: true, alpha: true
        });
        renderer.setSize(SCREEN_WIDTH, SCREEN_HEIGHT);
        //renderer.setPixelRatio(window.devicePixelRatio);
        renderer.domElement.style.position = "relative";
        renderer.domElement.style.top = MARGIN + 'px';
        container.appendChild(renderer.domElement);

        window.addEventListener('resize', onWindowResize);

        renderer.setClearColor(scene.fog.color, 1);
        renderer.autoClear = false;

        renderer.shadowMapEnabled = true;
        renderer.shadowMapSoft = true;


        initInfo();
        initMonitor();

        //Trackball controls
        //if (true) {
        //    controls = new THREE.TrackballControls(camera, renderer.domElement);
        //    controls.rotateSpeed = 1.0;
        //    controls.zoomSpeed = 1.2;
        //    controls.panSpeed = 0.2;
        //    controls.noZoom = false;
        //    controls.noPan = false;
        //    controls.staticMoving = false;
        //    controls.dynamicDampingFactor = 0.3;
        //    var radius = 100;
        //    controls.minDistance = 0.0;
        //    controls.maxDistance = radius * 1000;
        //    //controls.keys = [ 65, 83, 68 ]; // [ rotateKey, zoomKey, panKey ]
        //    controls.screen.width = SCREEN_WIDTH;
        //    controls.screen.height = SCREEN_HEIGHT;
        //}
    }

    function initInfo() {
        info = document.createElement('div');
        info.style.position = 'absolute';
        info.style.top = '10px';
        info.style.width = '100%';
        info.style.textAlign = 'center';
        //info.innerHTML = "<h1>Simulation</h1>";
        container.appendChild(info);
    }

    function initMonitor() {
        if (!self.monitorEnabled) {
            self.monitorData = { update: function () { } };
            return;
        }

        self.monitor = document.createElement('div');
        self.monitor.setAttribute('id', 'viewMonitor');
        self.monitor.style.position = 'absolute';
        self.monitor.style.color = 'white';
        self.monitor.style.top = '10px';
        self.monitor.style.left = '10px';
        self.monitor.style.width = '300px';
        self.monitor.style.textAlign = 'left';
        self.monitor.style.backgroundColor = 'black';
        container.appendChild(self.monitor);
        self.monitorData = { title: 'monitor', mousetrack: { mouseX: 0, mouseY: 0 }, shellPoint: { x: 0, y: 0, z: 0 } };
        self.monitorData.update = self.updateMonitor;
        self.updateMonitor();
    }

    //i love you butter
    function updateMonitor() {

        if (!self.monitorEnabled) return;

        var htmlWrapper = document.createElement('div');
        function readprop(p, val, innerHtml) {
            if (typeof (p) === 'object') {
                for (var j in p) {
                    readprop(j, p[j], innerHtml);
                }
            } else {
                if (val != null) {
                    var child = document.createElement('span');
                    innerHtml.appendChild(child);
                    var tnode = document.createTextNode(val + ' ');
                    child.appendChild(tnode);
                }
            }
        }
        for (var i in self.monitorData) {
            var innerDiv = document.createElement('div');
            readprop(self.monitorData[i], null, innerDiv);
            htmlWrapper.appendChild(innerDiv);
        }
        var e = document.getElementById('viewMonitor');
        var firstChild = e.firstChild;
        if (firstChild == null) e.appendChild(htmlWrapper);
        else e.replaceChild(htmlWrapper, firstChild);
    }

    function initCameras() {
        self.cameras = [];
        //var view = self.viewConfigs[self.viewConfigIndex];
        for (var vi = 0; vi < self.viewConfigs.length; vi++) {
            var view = self.viewConfigs[vi];
            for (var ci = 0; ci < view.length; ci++) {
                var camera = view[ci].camera;
                //camera.up.copy(view[ci].up);
                self.cameras.push(camera);
                self.scene.add(camera);
                //var v = new THREE.Vector3(1, 0, 1).normalize();
                //camera.up.set(v);
                camera.up.set(0, 0, 1);
                camera.position.set(0, 30, 20);
            }
        }
    }

    this.getMonitorData = function () {
        return self.monitorData;
    }

    this.activeCameras = function () {
        var activeCameras = [];
        for (var i = 0; i < self.viewConfigs.length; i++) activeCameras.push(self.viewConfigs[i].camera);
        return activeCameras;
    }

    this.nextCamIndex = function () {
        self.masterCamIndex++;
        if (self.masterCamIndex > self.cameras.length) self.masterCamIndex = 0;
        return self.masterCamIndex;
    }

    this.nextViewConfigIndex = function () {
        self.viewConfigIndex++;
        if (self.viewConfigIndex >= self.viewConfigs.length) self.viewConfigIndex = 0;
    }

    this.currentViewConfig = function () {
        return self.viewConfigs[self.viewConfigIndex];
    }

    var t = 0, newTime, delta;//??

    //================================

    function onWindowResize(event) {
        windowWidth = SCREEN_WIDTH = window.innerWidth;
        windowHeight = SCREEN_HEIGHT = window.innerHeight;
        renderer.setSize(SCREEN_WIDTH, SCREEN_HEIGHT);
        console.log(self.viewConfigs);
        for (var vci = 0; vci < self.viewConfigs.length; vci++) {
            console.warn('vci index ', vci, ' value ', self.viewConfigs[vci]);
            for (var vpi = 0; vpi < self.viewConfigs[vci].length; vpi++) {
                var viewPort = self.viewConfigs[vci][vpi];
                viewPort.camera.aspect = SCREEN_WIDTH / SCREEN_HEIGHT;
                viewPort.camera.updateProjectionMatrix();
                viewPort.camera.radius = (SCREEN_WIDTH + SCREEN_HEIGHT) / 4;
            }
        }

        //controls.screen.width = SCREEN_WIDTH;
        //controls.screen.height = SCREEN_HEIGHT;
    }

    function render() {
        //var masterCamera = self.cameras[self.masterCamIndex];

        //renderer.clear();

        if (self.viewConfigs == undefined) return;

        windowWidth = window.innerWidth;
        windowHeight = window.innerHeight;

        for (var ii = 0; ii < self.viewConfigs[self.viewConfigIndex].length; ++ii) {

            var viewPort = self.viewConfigs[self.viewConfigIndex][ii];
            var camera = viewPort.camera;

            //view.updateCamera(camera, scene, mouseX, mouseY);

            var left = Math.floor(windowWidth * viewPort.left);
            var bottom = Math.floor(windowHeight * viewPort.bottom);
            var width = Math.floor(windowWidth * viewPort.width);
            var height = Math.floor(windowHeight * viewPort.height);
            renderer.setViewport(left, bottom, width, height);
            renderer.setScissor(left, bottom, width, height);
            renderer.enableScissorTest(true);
            renderer.setClearColor(viewPort.background);

            camera.aspect = width / height;
            camera.updateProjectionMatrix();

            renderer.render(scene, camera);
        }
    }

};
