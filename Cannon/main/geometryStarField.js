CATALOG.geometryStarField =
	function (engine) {

		CATALOG.Actor.call(this);


		var texture = THREE.ImageUtils.loadTexture('./textures/galaxy_starfield.png');
		var material = new THREE.MeshBasicMaterial({
			fog: false,
			emmisive: 0xffffff,
			color: 0xffffff
		});

		const count = 10000;
		const minSize = 30;
		const maxSize = 100;
		const distance = 150000;
		const sides = 6;
		const oneThird = 1.0 / 3.0;
		const distanceSquared = Math.pow(distance, 2);
		var origin = new THREE.Vector3(0, 0, 0);
		for (var i = 0; i < count; i++) {
			//debugger;
			var r = Math.random() * (maxSize - minSize) + minSize;
			var ax = Math.random() * 2 * Math.PI;
			var ay = Math.random() * 2 * Math.PI - Math.PI;
			var geom = new THREE.CircleGeometry(r, sides);
			var circle = new THREE.Mesh(geom, material);
			var xp = Math.sin(ax) * distance + 100;
			var yp = Math.cos(ay) * distance + 10;
			var zp = Math.sqrt(distanceSquared - (Math.pow(xp, 2) + Math.pow(yp, 2))) + 60;
			engine.scene.add(circle);
			circle.position.set(xp, yp, zp);
			circle.lookAt(origin);
		}
		console.log('stars added');
	}

CATALOG.simpleStarField.prototype = Object.create(CATALOG.Actor.prototype);
CATALOG.simpleStarField.prototype.constructor = CATALOG.simpleStarField;