function doObjectLoader() {
    var manager = new THREE.LoadingManager();
    manager.onProgress = function (item, loaded, total) {
        //console.log(item, loaded, total);
    };
    var texture = new THREE.Texture();
    var onProgress = function (xhr) {
        //if (xhr.lengthComputable) {
        //    var percentComplete = xhr.loaded / xhr.total * 100;
        //    console.log(Math.round(percentComplete, 2) + '% downloaded');
        //}
    };
    var onError = function (xhr) {
        alert('Error');
    };
    var loader = new THREE.ImageLoader(manager);
    loader.load('./textures/DSC_0120.JPG', function (image) {
        texture.image = image;
        texture.needsUpdate = true;
    });
    // model
    var loader = new THREE.OBJLoader(manager);
    loader.load('./obj/thing.obj', function (object) {
        object.traverse(function (child) {
            if (child instanceof THREE.Mesh) {
                child.material.map = texture;
            }
        });

        object.position.set(10, 2, 5);
        var myscale = 1;
        object.scale.set(myscale, myscale, myscale);
        SCOTT.add(object);
    }, onProgress, onError);
}