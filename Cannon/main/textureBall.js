CATALOG.textureBall =
    function (options) {

        var self = this;
        CATALOG.Actor.call(this);

        this.deltaCounter = deltaCounter;
        this.tindex = tindex;
        this.material = material;
        this.step = step;

        var texture = [];
        var ttexture = [];
        var size = 256;
        var r = 512;

        var radius = 50;
        var position = new THREE.Vector3(30, 140, 48);
        if (options && options.position) {
            console.log('POSITIONS',options.position);
            position.set(options.position.x, options.position.y, options.position.z);
        }
        if (options && options.radius) radius = options.radius;

        texture[0] = new TG.Texture(size, size)
                    .add(new TG.SinX().frequency(0.05).tint(0.2,1.0,0.0))
                    .mul(new TG.SinX().frequency(0.08))
                    .add(new TG.SinY().frequency(0.01))
                    .mul(new TG.SinY().frequency(0.08))
                    .div(new TG.Number().tint(4, 2, 1))
                    .add(new TG.SinX().frequency(0.003).tint(0.5, 0, 0))
                    .mul(new TG.Twirl().strength(2.0).radius(r));
        texture.push(new TG.Texture(size, size)
                     .add(new TG.SinX().frequency(0.05).tint(.2,0.2,1.0))
                     .mul(new TG.SinX().frequency(0.08))
                     .add(new TG.SinY().frequency(0.01))
                     .mul(new TG.SinY().frequency(0.08))
                     .div(new TG.Number().tint(1, 7, 1))
                     .add(new TG.SinX().frequency(0.003).tint(0.5, 0, 0))
                     .mul(new TG.Twirl().strength(2.0).radius(r)));

        for (var t in texture) {
            ttexture.push(new THREE.Texture(texture[t].toCanvas()));
        }

        for (var index in ttexture) {
            ttexture[index].needsUpdate = true;
            ttexture[index].anisotropy = 256;
        }

        var deltaCounter = 0;
        var tindex = 0;
        
        //blockTexture.wrapS = THREE.RepeatWrapping;
        //blockTexture.wrapT = THREE.RepeatWrapping;
        //blockTexture.repeat.set(1, 1);

        //var material = new THREE.MeshLambertMaterial({
        //    emmisive: 0x8830ff,
        //    color: 0xffffff,
        //    map: ttexture[0],
        //    side: THREE.DoubleSide
        //});

        var material = new THREE.MeshPhongMaterial({
            map: ttexture[0],
            emmisive: 0x81848e,
            specular: 0x111111,
            shininess: 80
        });

        mesh = new THREE.Mesh(new THREE.SphereGeometry(radius, 128, 128), material);
        self.engine.scene.add(mesh);

        var cMaterial = self.engine.materials.common.jengaMaterial;
        // The ContactMaterial defines what happens when two materials meet.
        // In this case we want friction coefficient = 0.0 when the slippery material touches ground.

        //var sphere_ground = new CANNON.ContactMaterial(groundMaterial, cMaterial, {
        //    friction: .9,
        //    restitution: 0.3,
        //    contactEquationStiffness: 1e8,
        //    contactEquationRelaxation: 3
        //});
        //_r.world.addContactMaterial(sphere_ground);

        var body = new CANNON.Body({ mass: 100000, material: cMaterial, collisionFilterGroup: self.engine.collisionGroups.target, collisionFilterMask: self.engine.collisionGroups.target });
        var shape = new CANNON.Sphere(radius);
        body.addShape(shape);
        body.position.set(position.x, position.y, position.z);
        //body.position = { x: 0, y: 40, z: 30 };
        self.world.addBody(body);

        self.engine.syncMeshWithBody(mesh, body);

        self.engine.subscribeToUpdate(self);

        function step(t) {
            deltaCounter += t;
            if (deltaCounter > 1.0) {
                deltaCounter = 0;
                tindex = tindex ? 0 : 1;
                material.map = ttexture[tindex];
                //ttexture[tindex].needsUpdate = true;
            }
        }

    }

CATALOG.textureBall.prototype = Object.create(CATALOG.Actor.prototype);
CATALOG.textureBall.prototype.constructor = CATALOG.textureBall;
