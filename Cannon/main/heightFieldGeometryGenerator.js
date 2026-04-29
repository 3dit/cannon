    CATALOG.generateMeshForHeightFieldShape = function (body, material, updateShapeAndOrientation, offsetOverride) {

    var obj = new THREE.Object3D();

    for (var l = 0; l < body.shapes.length; l++) {
        var shape = body.shapes[l];

        var mesh;
        var geometry = new THREE.Geometry();

        var v0 = new CANNON.Vec3();
        var v1 = new CANNON.Vec3();
        var v2 = new CANNON.Vec3();
        for (var xi = 0; xi < shape.data.length - 1; xi++) {
            for (var yi = 0; yi < shape.data[xi].length - 1; yi++) {
                for (var k = 0; k < 2; k++) {
                    shape.getConvexTrianglePillar(xi, yi, k === 0);
                    v0.copy(shape.pillarConvex.vertices[0]);
                    v1.copy(shape.pillarConvex.vertices[1]);
                    v2.copy(shape.pillarConvex.vertices[2]);
                    v0.vadd(shape.pillarOffset, v0);
                    v1.vadd(shape.pillarOffset, v1);
                    v2.vadd(shape.pillarOffset, v2);
                    geometry.vertices.push(
                        new THREE.Vector3(v0.x, v0.y, v0.z),
                        new THREE.Vector3(v1.x, v1.y, v1.z),
                        new THREE.Vector3(v2.x, v2.y, v2.z)
                    );
                    var i = geometry.vertices.length - 3;
                    geometry.faces.push(new THREE.Face3(i, i + 1, i + 2));
                    //else geometry.faces.push(new THREE.Face3(i + 2, i + 1, i));
                }
            }
        }
        geometry.computeBoundingSphere();
        //geometry.computeVertexNormals();
        geometry.computeFaceNormals();
        mesh = new THREE.Mesh(geometry, material);

        mesh.receiveShadow = true;
        mesh.castShadow = true;
        if (mesh.children) {
            for (var i = 0; i < mesh.children.length; i++) {
                mesh.children[i].castShadow = true;
                mesh.children[i].receiveShadow = true;
                if (mesh.children[i]) {
                    for (var j = 0; j < mesh.children[i].length; j++) {
                        mesh.children[i].children[j].castShadow = true;
                        mesh.children[i].children[j].receiveShadow = true;
                    }
                }
            }
        }

        if (updateShapeAndOrientation) {
            if (offsetOverride != undefined) {
                var polarity = 1;
                mesh.position.set(offsetOverride.x * polarity, offsetOverride.y * polarity, offsetOverride.z * polarity);
            } else {
                var o = body.shapeOffsets[l];
                var q = body.shapeOrientations[l];
                mesh.position.set(o.x, o.y, o.z);
                mesh.quaternion.set(q.x, q.y, q.z, q.w);
            }
        }

        obj.add(mesh);
    }

    return obj;
}