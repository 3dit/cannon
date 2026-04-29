CATALOG.simpleStarField =
    function (engine) {

        CATALOG.Actor.call(this);

        var initial_opacity = 0.2;

        var texture = THREE.ImageUtils.loadTexture('./textures/galaxy_starfield.png');
        var material = new THREE.MeshBasicMaterial({
            map: texture,
            side: THREE.BackSide,
            fog: false,
            transparent: true,
            opacity:initial_opacity
            //emmisive:0xffffff
        });
        var geometry = new THREE.SphereGeometry(50000, 32, 32);
        var mesh = new THREE.Mesh(geometry, material);
        mesh.rotateOnAxis({ x: 1, y: 0, z: 0 }, Math.PI / 2.0);
        engine.scene.add(mesh);

        this.mesh = mesh;
        this.material = material;
        

        //dynamically dat.gui menu entry for opacity
        var folderName = 'Simple Stars';
        if (!engine.gui.__folders[folderName]) {
            if (engine.settings.opacity == undefined) engine.settings.opacity = initial_opacity * 100;
            var datfolder = engine.gui.addFolder(folderName);
            datfolder.add(engine.settings, 'opacity', 1, 100).onChange(function (value) {
                material.opacity = value / 100.0;
            });
        }


    }

CATALOG.simpleStarField.prototype = Object.create(CATALOG.Actor.prototype);
CATALOG.simpleStarField.prototype.constructor = CATALOG.simpleStarField;
