CATALOG['jengaTower'] = function (world, location, jengaMaterial) {
    var blockTexture = THREE.ImageUtils.loadTexture('./textures/wood01.jpg');
    blockTexture.anisotropy = 132;
    var m3 = new THREE.MeshLambertMaterial({
        emmisive: 0x000000,
        color: 0xffffff,
        map: blockTexture
    });
    this.bodies = [];//local in case it's needed

    var jengaTower = new CATALOG['Actor'](world);
    if (typeof jengaMaterial !== 'undefined') jengaTower.material = jengaMaterial;

    this.mass = 10;
    var size = 1.0;
    var gap = 0.012;
    var jsize = 3;
    var rf = 0.01; //random factor multiplier
    for (var i = 0; i < 16; i++) { // Layers
        for (var j = 0; j < 3; j++) {

            var body = new CANNON.Body({ mass: this.mass, material: jengaTower.material });

            var he = new CANNON.Vec3(size * jsize, size, size);
            var dx = 0;
            var dy = 1;
            if (i % 2 === 0) {
                he.set(size, size * jsize, size * .5);
                dx = 1;
                dy = 0;
            }

            var shape = new CANNON.Box(he);
            body.addShape(shape);
            body.allowSleep = true;

            var gap_adjusted = function () { return (Math.random() * (rf * rf)) + gap };
            body.position.set(
                location.x + (2 * (size + gap_adjusted()) * (j - 1) * dx) + Math.random() * rf,
                location.y + (2 * (size + gap_adjusted()) * (j - 1) * dy) + Math.random() * rf,
                location.z + (2 * (size + gap_adjusted()) * (i + 1)) + Math.random() * rf
            );

            this.bodies.push(body);//local

            world.addBody(body);

            //create a three.js shape which will be used to represent this body - gets update in event loop
            var tjsShape = new THREE.BoxGeometry(he.x * 2, he.y * 2, he.z * 2);
            var tjsMesh = new THREE.Mesh(tjsShape, m3);
            ENGINE.scene.add(tjsMesh);//threejs scene
            ENGINE.addToUpdateBodies({ mesh: tjsMesh, body: body });//all bodies that have to be updated in loop
        }

    }
    return jengaTower;
}