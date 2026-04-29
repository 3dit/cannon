CATALOG['generalSkyBox'] = function (options) {

    if (options == undefined) options = {};

    var type = options.type == undefined ? '1' : options.type;
    var scene = options.scene == undefined ? ENGINE.scene : options.scene;
    var rotating = options.rotating == undefined ? false : options.rotating;
    console.log('Film Shader', THREE.FilmShader);

    switch (type) {

        case '1':
        case 1:
            var c = 0x1b30d8;
            var e = 0x000000;
            var materials = [
                        new THREE.MeshBasicMaterial({ map: THREE.ImageUtils.loadTexture('textures/cube/skybox/px.jpg'), color: c, emmisive: e}), // right
                        new THREE.MeshBasicMaterial({ map: THREE.ImageUtils.loadTexture('textures/cube/skybox/nx.jpg'), color: c, emmisive: e}), // left
                        new THREE.MeshBasicMaterial({ map: THREE.ImageUtils.loadTexture('textures/cube/skybox/py.jpg'), color: c, emmisive: e}), // top
                        new THREE.MeshBasicMaterial({ map: THREE.ImageUtils.loadTexture('textures/cube/skybox/ny.jpg'), color: c, emmisive: e}), // bottom
                        new THREE.MeshBasicMaterial({ map: THREE.ImageUtils.loadTexture('textures/cube/skybox/pz.jpg'), color: c, emmisive: e}), // back
                        new THREE.MeshBasicMaterial({ map: THREE.ImageUtils.loadTexture('textures/cube/skybox/nz.jpg'), color: c, emmisive: e})  // front
            ];

            mesh = new THREE.Mesh(new THREE.BoxGeometry(100000, 100000, 100000, 7, 7, 7), new THREE.MeshFaceMaterial(materials));
            mesh.scale.x = -1;
            mesh.rotateX(Math.PI / 2.0);
            scene.add(mesh);
            if (rotating) {
                _r.m = mesh;
                setInterval(function () {
                    _r.m.rotateZ(Math.PI / 20000.0);
                }, 10);
            }

            break;
    }

}