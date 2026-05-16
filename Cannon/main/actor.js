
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

    /**
     * Build a CANNON.ConvexPolyhedron from a loaded THREE.Object3D.
     *
     * All child mesh vertices are collected in the object's local space (scaled),
     * reduced to a manageable point cloud via uniform decimation, then wrapped in
     * THREE.ConvexGeometry to guarantee a valid convex hull before being handed to
     * CANNON.ConvexPolyhedron.
     *
     * @param {THREE.Object3D} object3D  - The loaded mesh group (from OBJLoader).
     * @param {number}         scale     - The visual scale applied to the mesh.
     * @param {THREE.Vector3}  [offset]  - Optional centre offset in local space.
     * @returns {CANNON.ConvexPolyhedron|null}
     */
    /**
     * Convert a single CANNON shape into a matching Three.js wireframe mesh,
     * positioned and rotated by the shape's local offset and quaternion
     * (as stored in body.shapeOffsets[i] / body.shapeOrientations[i]).
     *
     * Supports: CANNON.Box, CANNON.ConvexPolyhedron, CANNON.Cylinder, CANNON.Sphere.
     * Returns null for unsupported shape types.
     *
     * @param {CANNON.Shape}      shape
     * @param {CANNON.Vec3}       offset      local offset from body origin
     * @param {CANNON.Quaternion} orientation local rotation
     * @returns {THREE.Mesh|null}
     */
    this.cannonShapeToWireframeMesh = function (shape, offset, orientation) {
        var geom = null;
        var mat  = new THREE.MeshBasicMaterial({
            color: 0x00ff88,
            wireframe: true,
            transparent: true,
            opacity: 0.65,
            depthTest: false,
            depthWrite: false
        });

        switch (shape.type) {
            case CANNON.Shape.types.BOX:
                var he = shape.halfExtents;
                geom = new THREE.BoxGeometry(he.x * 2, he.y * 2, he.z * 2);
                break;

            case CANNON.Shape.types.CONVEXPOLYHEDRON:
                geom = new THREE.Geometry();
                for (var vi = 0; vi < shape.vertices.length; vi++) {
                    var sv = shape.vertices[vi];
                    geom.vertices.push(new THREE.Vector3(sv.x, sv.y, sv.z));
                }
                for (var fi = 0; fi < shape.faces.length; fi++) {
                    var face = shape.faces[fi];
                    // Fan-triangulate convex polygon faces
                    for (var ti = 1; ti < face.length - 1; ti++) {
                        geom.faces.push(new THREE.Face3(face[0], face[ti], face[ti + 1]));
                    }
                }
                geom.computeFaceNormals();
                break;

            case CANNON.Shape.types.CYLINDER:
                // CANNON stores radiusTop, radiusBottom, height, numSegments
                geom = new THREE.CylinderGeometry(
                    shape.radiusTop, shape.radiusBottom,
                    shape.height, shape.numSegments || 8
                );
                break;

            case CANNON.Shape.types.SPHERE:
                geom = new THREE.SphereGeometry(shape.radius, 10, 8);
                break;

            default:
                return null;
        }

        var mesh = new THREE.Mesh(geom, mat);
        mesh.renderOrder = 998;

        if (offset) {
            mesh.position.set(offset.x, offset.y, offset.z);
        }
        if (orientation) {
            mesh.quaternion.set(orientation.x, orientation.y, orientation.z, orientation.w);
        }

        return mesh;
    };

    /**
     * Build a THREE.Object3D containing wireframe ghost meshes for every collision
     * shape on a CANNON.Body.  The returned object should be added to the scene and
     * kept in sync with the body each frame (position + quaternion copy).
     *
     * @param {CANNON.Body} body
     * @returns {THREE.Object3D}
     */
    this.buildBodyHitboxGhost = function (body) {
        var container = new THREE.Object3D();
        container.visible = false;
        container.renderOrder = 998;

        for (var i = 0; i < body.shapes.length; i++) {
            var shapeMesh = this.cannonShapeToWireframeMesh(
                body.shapes[i],
                body.shapeOffsets[i],
                body.shapeOrientations[i]
            );
            if (shapeMesh) container.add(shapeMesh);
        }

        return container;
    };

    this.meshToConvexShape = function (object3D, scale, offset) {
        var rawVerts = [];
        var s = (typeof scale === 'number' && scale > 0) ? scale : 1;

        object3D.traverse(function (child) {
            if (!(child instanceof THREE.Mesh)) return;
            var geom = child.geometry;
            if (!geom) return;

            // Support both BufferGeometry and legacy Geometry
            if (geom instanceof THREE.BufferGeometry) {
                var pos = geom.attributes.position;
                if (!pos) return;
                for (var i = 0; i < pos.count; i++) {
                    rawVerts.push(new THREE.Vector3(
                        pos.getX(i) * s,
                        pos.getY(i) * s,
                        pos.getZ(i) * s
                    ));
                }
            } else {
                for (var v = 0; v < geom.vertices.length; v++) {
                    rawVerts.push(new THREE.Vector3(
                        geom.vertices[v].x * s,
                        geom.vertices[v].y * s,
                        geom.vertices[v].z * s
                    ));
                }
            }
        });

        if (rawVerts.length < 4) return null;

        // Apply optional local-space offset to every vertex
        if (offset) {
            for (var oi = 0; oi < rawVerts.length; oi++) {
                rawVerts[oi].add(offset);
            }
        }

        // Decimate: pick at most MAX_VERTS evenly-spaced samples so ConvexGeometry
        // stays fast and ConvexPolyhedron stays within its face-count limits.
        var MAX_VERTS = 64;
        var decimated = [];
        if (rawVerts.length <= MAX_VERTS) {
            decimated = rawVerts.slice();
        } else {
            var step = rawVerts.length / MAX_VERTS;
            for (var di = 0; di < MAX_VERTS; di++) {
                decimated.push(rawVerts[Math.floor(di * step)]);
            }
        }

        // Build a proper convex hull via THREE.ConvexGeometry
        var hullGeom;
        try {
            hullGeom = new THREE.ConvexGeometry(decimated);
        } catch (e) {
            console.warn('meshToConvexShape: ConvexGeometry failed, falling back to AABB', e);
            return null;
        }

        // Convert THREE hull faces+vertices → CANNON arrays
        var cannonVerts = [];
        for (var cv = 0; cv < hullGeom.vertices.length; cv++) {
            var hv = hullGeom.vertices[cv];
            cannonVerts.push(new CANNON.Vec3(hv.x, hv.y, hv.z));
        }
        var cannonFaces = [];
        for (var cf = 0; cf < hullGeom.faces.length; cf++) {
            var f = hullGeom.faces[cf];
            cannonFaces.push([f.a, f.b, f.c]);
        }

        if (cannonVerts.length < 4 || cannonFaces.length < 4) return null;

        return new CANNON.ConvexPolyhedron(cannonVerts, cannonFaces);
    };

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