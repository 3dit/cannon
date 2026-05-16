ENGINE_FUNC.prototype.create_dat_gui = function (settings, engine) {
    var gui = null;

    if (window.dat != undefined) {
        gui = new dat.GUI();

        gui.domElement.parentNode.style.zIndex = 120;

        //Scott's folder
        var sf = gui.addFolder("Scott's Controls");
        sf.add(settings, 'chaseCamRelX').min(-50).max(50).onChange(function (x) {
        });
        sf.add(settings, 'chaseCamRelY').min(-50).max(50).onChange(function (y) {
        });
        sf.add(settings, 'chaseCamRelZ').min(-50).max(50).onChange(function (z) {
        });
        sf.add(settings, 'cameraFOV').min(0).max(180).onChange(function (newFOV) {
        });
        sf.add(settings, 'shellVelocity').min(100).max(5000).step(50);
        sf.add(settings, 'aimMaxRate').min(0.05).max(1.5).step(0.05).name('aim speed');
        sf.add(settings, 'aimExtent').min(0.2).max(1.0).step(0.05).name('aim extent');
        sf.add(settings, 'aimExponent').min(0.1).max(2.0).step(0.05).name('aim exponent');

        // World folder
        var wf = gui.addFolder('World');
        // Pause
        wf.add(settings, 'paused').onChange(function (p) {
            /*if(p){
                smoothie.stop();
            } else {
                smoothie.start();
            }*/
        });
        wf.add(settings, 'stepFrequency', 60, 60 * 10).step(60);
        var maxg = 100;
        wf.add(settings, 'gx', -maxg, maxg).onChange(function (gx) {
            if (!isNaN(gx)) {
                world.gravity.set(gx, settings.gy, settings.gz);
            }
        });
        wf.add(settings, 'gy', -maxg, maxg).onChange(function (gy) {
            if (!isNaN(gy))
                world.gravity.set(settings.gx, gy, settings.gz);
        });
        wf.add(settings, 'gz', -maxg, maxg).onChange(function (gz) {
            if (!isNaN(gz))
                world.gravity.set(settings.gx, settings.gy, gz);
        });
        wf.add(settings, 'quatNormalizeSkip', 0, 50).step(1).onChange(function (skip) {
            if (!isNaN(skip)) {
                world.quatNormalizeSkip = skip;
            }
        });
        wf.add(settings, 'quatNormalizeFast').onChange(function (fast) {
            world.quatNormalizeFast = !!fast;
        });

        // Solver folder
        var sf = gui.addFolder('Solver');
        sf.add(settings, 'iterations', 1, 50).step(1).onChange(function (it) {
            world.solver.iterations = it;
        });
        sf.add(settings, 'k', 10, 10000000).onChange(function (k) {
            self.setGlobalSpookParams(settings.k, settings.d, 1 / settings.stepFrequency);
        });
        sf.add(settings, 'd', 0, 20).step(0.1).onChange(function (d) {
            self.setGlobalSpookParams(settings.k, settings.d, 1 / settings.stepFrequency);
        });
        sf.add(settings, 'tolerance', 0.0, 10.0).step(0.01).onChange(function (t) {
            world.solver.tolerance = t;
        });

        //fun
        var fun = gui.addFolder('Stuff');
        fun.add(settings, 'shellcamforward', true).onChange(function (c) {
            engine.setShellCamForward(c);
        });
        fun.add(settings, 'shellcamreverse', true).onChange(function (c) {
            engine.setShellCamReverse(c);
        });

        fun.add(settings, 'alpha', 0, 360).step(5).onChange(function(alpha) {
            engine.orientation.alpha = alpha;
        });
        fun.add(settings, 'beta', -180, 180).step(5).onChange(function (beta) {
            engine.orientation.beta = beta;
        });
        fun.add(settings, 'gamma', -90, 90).step(5).onChange(function (gamma) {
            engine.orientation.gamma = gamma;
        });

        // Detonation folder
        var det = gui.addFolder('Detonation');
        det.add(settings, 'detonScaleRef', 100, 5000).step(50)
            .name('scale ref vel');
        det.add(settings, 'detonLifetime', 0.5, 10.0).step(0.1)
            .name('lifetime (s)');
        det.add(settings, 'fireballMaxR', 0.0, 5.0).step(0.1)
            .name('fireball size');
        det.add(settings, 'shockwaveMaxR', 0.0, 5.0).step(0.1)
            .name('shockwave radius');
        det.add(settings, 'shockwaveDur', 0.05, 2.0).step(0.05)
            .name('shockwave dur (s)');
        det.add(settings, 'sparkCount', 0, 200).step(1)
            .name('spark count');
        det.add(settings, 'sparkSpeed', 0.0, 5.0).step(0.1)
            .name('spark speed');
        det.add(settings, 'debrisHeavy', 0, 200).step(5)
            .name('debris heavy');
        det.add(settings, 'debrisShrap', 0, 500).step(10)
            .name('debris shrap');
        det.add(settings, 'flashPeak', 0, 50).step(1)
            .name('flash peak');
        det.add(settings, 'blastPeak', 0, 100).step(1)
            .name('blast peak');
        det.add(settings, 'shakeScale', 0.0, 5.0).step(0.1)
            .name('shake scale');
        det.add(settings, 'blastImpulse', 0, 50000).step(500)
            .name('blast impulse');
        det.add(settings, 'screenFlashEnabled')
            .name('screen flash');

        // Debug folder
        var dbg = gui.addFolder('Debug');
        dbg.add(settings, 'showHitboxes')
            .name('Show Hitboxes')
            .onChange(function (v) {
                // Notify all tanks to show/hide their hitbox ghosts
                var tanks = engine.actors.tanks;
                for (var i = 0; i < tanks.length; i++) {
                    if (tanks[i].setHitboxVisible) tanks[i].setHitboxVisible(v);
                }
            });
    }

    return gui;
}