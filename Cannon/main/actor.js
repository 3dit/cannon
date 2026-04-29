
CATALOG.Actor = function () {

    var self = this;
    
    var engine = this.engine = ENGINE;
    var world = this.world = ENGINE.world;
    var scene = this.scene = ENGINE.scene;
    var gui = this.gui = ENGINE.gui;

    this.texture = null;
    this.three = {};
    this.mesh = null;
    this.three.mesh = null;
    this.ready = false;
	this.mass = 0;

	engine.cache.common = engine.cache.common || {};
	engine.cache.common.material = engine.cache.common.material || new CANNON.Material("CommonMaterial");
	this.material = engine.cache.common.material;

    this.id = engine.state.actorIdTracker++;

    //if (typeof options !== 'undefined') {
    //    if (options.material) this.material = options.material;
    //}

    this.getMesh = function () {
        return this.mesh;
    }

    this.visualRefs = function () {
        return [];
    }

    this.loadObject = function (config) {
        var objectPath = config.path;
        var objectTexturePath = typeof config.texture === 'undefined' ? null : config.texture;
        var scale = typeof config.scale === 'undefined' ? 1 : config.scale;
        var position = config.position ? config.position : { x: 0, y: 0, z: 0 };
        var callback = config.callback;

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
        if (objectTexturePath) {
            var loader = new THREE.ImageLoader(manager);
            loader.load(objectTexturePath, function (image) {
                texture.image = image;
                texture.needsUpdate = true;
                this.texture = texture;
            });
        }
        // model
        var loader = new THREE.OBJLoader(manager);
        loader.load(objectPath, function (object) {
            object.traverse(function (child) {
                if (child instanceof THREE.Mesh) {
                    child.geometry.computeFaceNormals();
                    child.geometry.computeVertexNormals();
                    if (objectTexturePath) {
                        child.material.map = texture;
                    }
                }
            });

            object.position.set(position.x, position.y, position.z);
            object.scale.set(scale, scale, scale);
            this.mesh = object;
            this.ready = true;
            if (callback) callback(object);
        }, onProgress, onError);
    }
}