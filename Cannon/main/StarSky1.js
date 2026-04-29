CATALOG['starSky'] = function (options) {
    //stars_16384_8192_16_30.tga
    if (options == undefined) options = {};
    var scene = options.scene == undefined ? ENGINE.scene : options.scene;

    var sphereTexture = THREE.ImageUtils.loadTexture('./textures/stars_16384_8192_16_30.tga');
    sphereTexture.anisotropy = 132;
    var tjsMaterial = new THREE.MeshLambertMaterial({
        emmisive: 0x000000,
        color: 0xffffff,
        map: sphereTexture,
        side: THREE.DoubleSide
    });
    var tjShape = new THREE.SphereGeometry(100, 32, 32);
    var tjMesh = new THREE.Mesh(tjShape, tjsMaterial);
    scene.add(tjMesh);
}