CATALOG.skyEffect = function (options) {

    if (options == undefined) options = {};

    var self = this;

    var scene = self.scene = options.scene == undefined ? ENGINE.scene : options.scene;
    var gui = self.gui = options.gui == undefined ? ENGINE.gui : options.gui;
    var lenseFlareEnabled = self.lenseFlareEnabled = options.lenseFlareEnabled == undefined ? false : options.lenseFlareEnabled;

    var defaults = {
        turbidity: 9.4,
        reileigh: 1,
        mieCoefficient: 0.007,
        mieDirectionalG: 0.67,
        luminance: .57,
        //inclination: 0.505, // elevation / inclination
        inclination: .24,
        azimuth: 0.25,
        sun: false,
        tester:1.0,
        nightAmbient: 0.25
    }

    for (var i in defaults) {
        if (!(i in options)) {
            options[i] = defaults[i];
        }
    }

    var sky, sunSphere;

    init();

    function init() {

        // Add Sky Mesh
        sky = new THREE.Sky();
        scene.add(sky.mesh);

        self.textureFlare0 = THREE.ImageUtils.loadTexture("./textures/lensflare/lensflare0.png");
        self.textureFlare2 = THREE.ImageUtils.loadTexture("./textures/lensflare/lensflare2.png");
        self.textureFlare3 = THREE.ImageUtils.loadTexture("./textures/lensflare/lensflare3.png");


        // Add Sun Helper
        sunSphere = new THREE.Mesh(new THREE.SphereGeometry(20000, 30, 30),
            new THREE.MeshBasicMaterial({ color: 0xffffff, wireframe: false }));
        sunSphere.position.x = -70000000;
        sunSphere.visible = true;
        scene.add(sunSphere);

        self.tester = new THREE.Mesh(new THREE.SphereGeometry(100, 10, 10), new THREE.MeshBasicMaterial({ color: 0xffdddd, wireframe: false }));
        //scene.add(self.tester);

        if(self.lenseFlareEnabled) addLight(0.995, 0.5, 0.9, sunSphere.position.x, sunSphere.position.y, sunSphere.position.z);

        var effectController = self.effectController = options;

        var distance = 400000;

        var guiChanged = self.guiChanged = function() {

            var uniforms = sky.uniforms;
            uniforms.turbidity.value = effectController.turbidity;
            uniforms.reileigh.value = effectController.reileigh;
            uniforms.luminance.value = effectController.luminance;
            uniforms.mieCoefficient.value = effectController.mieCoefficient;
            uniforms.mieDirectionalG.value = effectController.mieDirectionalG;

            var theta = Math.PI * (effectController.inclination - 0.5);
            var phi = 2 * Math.PI * (effectController.azimuth - 0.5);

            sunSphere.position.x = distance * Math.cos(phi);
            sunSphere.position.y = distance * Math.sin(phi) * Math.sin(theta);
            sunSphere.position.z = distance * Math.sin(phi) * Math.cos(theta);

            var theta2 = Math.PI * (effectController.inclination - 1.0); //because we are rotating within the shader, this is 90 degrees off so we adjust to match
            var phi2 = 2 * Math.PI * (effectController.azimuth - 0.5);
            self.tester.position.x = distance * Math.cos(phi2);
            self.tester.position.y = distance * Math.sin(phi2) * Math.sin(theta2);
            self.tester.position.z = distance * Math.sin(phi2) * Math.cos(theta2);


            sunSphere.visible = effectController.sun;

            sky.uniforms.sunPosition.value.copy(sunSphere.position);

            //fac = 0.3;
            //self.tester.position.copy(sunSphere.position);
            //self.tester.position.x = sunSphere.position.x * fac;
            //self.tester.position.y = sunSphere.position.y * fac;
            //self.tester.position.z = -sunSphere.position.z * fac;
            self.tester.scale.x = self.tester.scale.y = self.tester.scale.z = effectController.tester;

            if (self.lenseFlareEnabled) {
                var n = 100.0;
                var x1 = self.tester.position.x / n;
                var y1 = self.tester.position.y / n;
                var z1 = self.tester.position.z / n;
                var p1 = { x: x1, y: y1, z: z1 };
                self.flareLight.position.copy(p1);
                self.lenseFlare.position.copy(self.tester.position);
            }
        }

        var skyf = gui.addFolder("Sky Shader");
        skyf.add(effectController, "turbidity", 1.0, 20.0, 0.1).onChange(guiChanged);
        skyf.add(effectController, "reileigh", 0.0, 4, 0.001).onChange(guiChanged);
        skyf.add(effectController, "mieCoefficient", 0.0, 0.1, 0.001).onChange(guiChanged);
        skyf.add(effectController, "mieDirectionalG", 0.0, 1, 0.001).onChange(guiChanged);
        skyf.add(effectController, "luminance", 0.0, 2).onChange(guiChanged);
        skyf.add(effectController, "inclination", 0, 1, 0.0001).onChange(guiChanged);
        skyf.add(effectController, "azimuth", 0, 1, 0.0001).onChange(guiChanged);
        skyf.add(effectController, "sun").onChange(guiChanged);
        skyf.add(effectController, "tester", 1.0, 1000.0, 1.0).onChange(guiChanged);
        skyf.add(effectController, "nightAmbient", 0.0, 1.0, 0.01).name("Night Ambient").onChange(guiChanged);

        guiChanged();

    }

    function addLight(h, s, l, x, y, z) {

        var light = self.flareLight = new THREE.SpotLight(0xffffff, 1.0, 0, Math.PI/2.0, 1.0, 1, true );
        //light.color.setHSL(h, s, l);
        light.position.set(x, y, z);
        light.target.position.set(0, 0, 0);
        scene.add(light);

        var flareColor = new THREE.Color(0xffffff);
        flareColor.setHSL(h, s, l + 0.5);

        var lensFlare = self.lenseFlare = new THREE.LensFlare(self.textureFlare0, 150, 0.0, THREE.AdditiveBlending, flareColor);

        lensFlare.add(self.textureFlare2, 512, 0.0, THREE.AdditiveBlending);
        lensFlare.add(self.textureFlare2, 512, 0.0, THREE.AdditiveBlending);
        lensFlare.add(self.textureFlare2, 512, 0.0, THREE.AdditiveBlending);

        lensFlare.add(self.textureFlare3, 60, 0.6, THREE.AdditiveBlending);
        lensFlare.add(self.textureFlare3, 70, 0.7, THREE.AdditiveBlending);
        lensFlare.add(self.textureFlare3, 120, 0.9, THREE.AdditiveBlending);
        lensFlare.add(self.textureFlare3, 70, 1.0, THREE.AdditiveBlending);

        lensFlare.customUpdateCallback = lensFlareUpdateCallback;
        lensFlare.position.copy(light.position);

        scene.add(lensFlare);

    }

    function lensFlareUpdateCallback(object) {
        var f, fl = object.lensFlares.length;
        var flare;
        var vecX = -object.positionScreen.x * 2;
        var vecY = -object.positionScreen.y * 2;

        for (f = 0; f < fl; f++) {

            flare = object.lensFlares[f];

            flare.x = object.positionScreen.x + vecX * flare.distance;
            flare.y = object.positionScreen.y + vecY * flare.distance;

            flare.rotation = 0;

        }

        object.lensFlares[2].y += 0.025;
        object.lensFlares[3].rotation = object.positionScreen.x * 0.5 + THREE.Math.degToRad(45);

    }

    var time = 0;

    // Starlight / sky ambient lighting.
    // A HemisphereLight gives geometry two-toned ambient shading (sky vs ground),
    // which reads much better than a flat AmbientLight on terrain and buildings.
    // A very faint DirectionalLight stands in for moonlight — gives surfaces a
    // subtle directional cue so flat areas aren't completely featureless at night.
    var hemiLight = new THREE.HemisphereLight(0xffffff, 0xffffff, 0.0);
    scene.add(hemiLight);

    var moonLight = new THREE.DirectionalLight(0x8899bb, 0.0);
    moonLight.position.set(-0.3, 1.0, 0.5).normalize();
    scene.add(moonLight);

    // Colors for the two ends of the day/night cycle.
    var nightSkyColor    = new THREE.Color(0x0d1428); // cold blue-white — starlit sky
    var nightGroundColor = new THREE.Color(0x060a10); // very dark blue-green — ground at night
    var daySkyColor      = new THREE.Color(0x3f7ab5); // daylight sky blue
    var dayGroundColor   = new THREE.Color(0x5a4225); // warm earth

    var _skyColor    = new THREE.Color();
    var _groundColor = new THREE.Color();

    (function tickAmbient() {
        requestAnimationFrame(tickAmbient);

        // Normalised sun height: +1 = overhead, 0 = horizon, -1 = directly below.
        // sunPosition is at distance 400000 so dividing gives the sine of elevation.
        var sunY = sky.uniforms.sunPosition.value.y / 400000.0;

        // Day blend: 0 at and below horizon, ramps to 1 by 10° above it.
        // This keeps the transition tight around sunset/sunrise.
        var day = Math.max(0.0, Math.min(1.0, sunY / 0.10));

        _skyColor.copy(nightSkyColor).lerp(daySkyColor, day);
        _groundColor.copy(nightGroundColor).lerp(dayGroundColor, day);

        hemiLight.color.copy(_skyColor);
        hemiLight.groundColor.copy(_groundColor);

        // Night: starlight ambient is user-controlled via nightAmbient. Twilight:
        // ramps to 0 as daytime lights take over. During the day the hemisphere is
        // kept very low so it doesn't wash out the directional sunlight.
        var nightAmt = self.effectController.nightAmbient;
        hemiLight.intensity = nightAmt - day * Math.min(nightAmt, 0.20);

        // Moonlight is only present at night and dims quickly past the horizon.
        var nightFactor = Math.max(0.0, Math.min(1.0, -sunY / 0.05));
        moonLight.intensity = nightFactor * 0.12;
    })();

}