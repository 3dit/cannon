function doScottLoadTest() {

    console.log(THREE.ObjectLoader);

    // texture
    var manager = new THREE.LoadingManager();
    manager.onProgress = function (item, loaded, total) {

        console.log(item, loaded, total);

    };

    //var texture = new THREE.Texture();
    var material = new THREE.MeshBasicMaterial({ color: 'yellow', side: THREE.DoubleSide });

    var onProgress = function (xhr) {
        if (xhr.lengthComputable) {
            var percentComplete = xhr.loaded / xhr.total * 100;
            console.log(Math.round(percentComplete, 2) + '% downloaded');
        }
    };

    var onError = function (xhr) {
        alert('error');
        console.log(xhr);
    };


    var loader = new THREE.ImageLoader(manager);
    //loader.load('textures/UV_Grid_Sm.jpg', function (image) {

    //    texture.image = image;
    //    texture.needsUpdate = true;

    //});

    // model

    var loader = new THREE.OBJLoader(manager);
    loader.load('../obj/test.obj', function (object) {

        object.traverse(function (child) {

            if (child instanceof THREE.Mesh) {
                //child.material.map = texture;
                child.material = material;
            }
        });

        object.position.x = 0;
        object.position.y = 0;
        object.position.z = 0;
        object.scale.set(.0001, .0001, .0001);
        SCOTT.add(object);
        console.log(object);

    }, onProgress, onError);

    //


}