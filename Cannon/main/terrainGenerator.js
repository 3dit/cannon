CATALOG.terrain = function (callbackFunc) {

	CATALOG.Actor.call(this);
	var self = this;

	self.hfSize = 5000.0;	// heightfield size
	self.hfTileSize = 0.0;	// heightfield units (calculated later)

	var cWorld = this.cWorld = this.world;


	manualGeneration();

	//createSVGLandscape(); <-- CREATE SVG TEXTURE FOR LANDSCAPE, REQUIRES game_SVGTerrainTexture.html to be added back to game.html

	//loadExistingData();



	//old way
	function manualGeneration() {


		$("#svgContainer").css('display', 'none');

		//self.tex_terrain = generateTexture();
		self.tex_terrain = THREE.ImageUtils.loadTexture(
			'./textures/sand.jpg', {},
			function () {

				self.tex_terrain.wrapS = self.tex_terrain.wrapT = THREE.RepeatWrapping;
				self.tex_terrain.repeat.set(10, 10);

				var img = new Image();
				img.onload = function () { onLoadedHF(this); };
				img.src = './/textures/terrain002.png';
			}
		);



		//self.tex_terrain = THREE.ImageUtils.loadTexture(
		//    './textures/sand.jpg', {},
		//    function () {
		//
		//    }
		//);
	}

	function manualGenerationSVG() {

		//self.tex_terrain = generateTexture();
		createSVGTexture(function (texture) {
			self.tex_terrain = texture;

			self.tex_terrain.wrapS = self.tex_terrain.wrapT = THREE.RepeatWrapping;
			self.tex_terrain.repeat.set(10, 10);

			var img = new Image();
			img.onload = function () { onLoadedHF(this); };
			img.src = './/textures/terrain002.png';
		}
		);



		//self.tex_terrain = THREE.ImageUtils.loadTexture(
		//    './textures/sand.jpg', {},
		//    function () {
		//
		//    }
		//);
	}



	//new way
	function loadExistingData() {
		self.tex_terrain = THREE.ImageUtils.loadTexture('./textures/sand.jpg', {},
			function () {
				var data = { hfdata: CATALOG.landscape01, w: 256, h: 256 };
				loadExistingHFData(data);


				//self.tex_terrain = generateTexture();
				self.tex_terrain.wrapS = this.tex_terrain.wrapT = THREE.RepeatWrapping;
				self.tex_terrain.repeat.set(10, 10);
			}
		);
	}

	function loadExistingDataSVG() {
		var texture = createSVGTexture();
		setTimeout(function () {
			self.tex_terrain = texture;
			//self.tex_terrain = THREE.ImageUtils.loadTexture('./textures/sand.jpg', {},
			//	function () {
			var data = { hfdata: CATALOG.landscape01, w: 256, h: 256 };
			loadExistingHFData(data);

			//self.tex_terrain = generateTexture();
			self.tex_terrain.wrapS = this.tex_terrain.wrapT = THREE.RepeatWrapping;
			self.tex_terrain.repeat.set(10, 10);
			//	}
			//);
			//});
		}, 2500);
	}

	function createSVGLandscape() {

		var svg = document.getElementById("groundsvg");
		var svgData = (new XMLSerializer()).serializeToString(svg);
		var canvas = document.createElement("canvas");
		var svgSize = svg.getBoundingClientRect();
		canvas.width = svgSize.width;
		canvas.height = svgSize.height;
		var ctx = canvas.getContext("2d");

		var img = document.createElement("img");
		img.setAttribute("src", "data:image/svg+xml;base64," + window.btoa(unescape(encodeURIComponent(svgData))));

		img.onload = function () {
			//setTimeout(function () {
			ctx.drawImage(img, 0, 0);

			var texture = new THREE.Texture(canvas);

			var svgContainer = $("#svgContainer");
			$(svgContainer).css('display', 'none');


			//var material = new THREE.MeshBasicMaterial({ map: texture });

			texture.generateMipmaps = false;
			texture.minFilter = THREE.LinearFilter;
			texture.magFilter = THREE.LinearFilter;

			//material.map.minFilter = THREE.LinearFilter;

			texture.needsUpdate = true;

			self.tex_terrain = texture;

			var materials = [];
			materials.push(new THREE.MeshLambertMaterial({
				shading: THREE.FlatShading, color: 0xFFFFFF, ambient: 0x111111, map: texture
			}));
			materials.push(new THREE.MeshLambertMaterial({
				shading: THREE.FlatShading, color: 0xFFFFFF, ambient: 0x111111, map: texture
			}));

			//shading: THREE.FlatShading, color: 0xFFFFFF, ambient: 0x111111, map: self.tex_terrain

			self.tex_terrain.wrapS = self.tex_terrain.wrapT = THREE.RepeatWrapping;
			//self.tex_terrain.repeat.set(1, 1);

			var img2 = new Image();
			img2.onload = function () { onLoadedHF(this); };
			img2.src = './/textures/terrain002.png';
			//var geometry = new THREE.SphereGeometry(3, 50, 50, 0, Math.PI * 2, 0, Math.PI * 2);
			//var material = new THREE.MeshBasicMaterial({ map: texture });
			//material.map.minFilter = THREE.LinearFilter;
			//mesh = new THREE.Mesh(geometry, material);
			//scene.add(mesh);
			//},5000);
		};
		return img;
	}

	function generateTexture() {
		var size = 128;
		var r = 40;
		var t = (new TG.Texture(size, size)
			.add(new TG.SinX().frequency(0.05).tint(0.3, 0.3, 0.0))
			.mul(new TG.SinX().frequency(0.08))
			.add(new TG.SinY().frequency(0.01))
			.mul(new TG.SinY().frequency(0.08))
			.div(new TG.Number().tint(0.1, 0.1, 0.3))
			.add(new TG.SinX().frequency(0.003).tint(0.2, 0.5, 0.1))
			.mul(new TG.Twirl().strength(2.0).radius(r)));

		var texture = new THREE.Texture(t.toCanvas());
		texture.needsUpdate = true;
		texture.anisotropy = 256;
		return texture;
	}

	function makeTerrainMeshFromCShape(shape, materials) {
		//  build heightfield geometry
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
				}
			}
		}
		geometry.computeBoundingSphere();
		geometry.computeFaceNormals();

		// texture coordinates
		geometry.computeBoundingBox();
		var max = geometry.boundingBox.max,
			min = geometry.boundingBox.min;
		var txScale = 0.025;
		var offset = new THREE.Vector2(0 - min.x, 0 - min.y);
		var range = new THREE.Vector2((max.x - min.x) * txScale, (max.y - min.y) * txScale);
		var faces = geometry.faces;

		for (var i = 0, n = faces.length; i < n; ++i) {
			var v1 = geometry.vertices[faces[i].a],
				v2 = geometry.vertices[faces[i].b],
				v3 = geometry.vertices[faces[i].c];
			geometry.faceVertexUvs[0].push([
				new THREE.Vector2((v1.x + offset.x) / range.x, (v1.y + offset.y) / range.y),
				new THREE.Vector2((v2.x + offset.x) / range.x, (v2.y + offset.y) / range.y),
				new THREE.Vector2((v3.x + offset.x) / range.x, (v3.y + offset.y) / range.y)
			]);
		}
		geometry.uvsNeedUpdate = true;

		var mesh;

		//  make the mesh
		if (typeof materials == 'undefined') {
			mesh = new THREE.Mesh(
				geometry, new THREE.MeshLambertMaterial({
					shading: THREE.FlatShading, color: 0xFFFFFF, ambient: 0x111111, map: self.tex_terrain
				}));
		} else {
			mesh = new THREE.Mesh(geometry, new THREE.MeshFaceMaterial(materials));
		}

		return mesh;
	}

	function loadExistingHFData(data) {
		var hfdata = data.hfdata;
		var w = data.width;
		var h = data.height;

		self.hfTileSize = self.hfSize / (w - 1);
		var maxHeight = 235.0;
		var minHeight = 1;
		var totalHeight = maxHeight - minHeight;

		console.log("creating cannon heightfield...");
		console.log('Height Field Element Size ' + self.hfTileSize);
		self.cHfShape = new CANNON.Heightfield(hfdata, {
			elementSize: self.hfTileSize //, minValue: 0.0, maxValue: maxHeight
		});
		self.cHfBody = new CANNON.Body({
		    mass: 0,
		    collisionFilterGroup: ENGINE.collisionGroups.target,
            collisionFilterMask: -1  // accept all groups so shell rays can detect terrain
		});
		self.cHfBody.addShape(self.cHfShape);

		var w = 100;
		var h = 100;

		var px = -w * self.cHfShape.elementSize / 2;
		var py = -h * self.cHfShape.elementSize / 2;

		self.cHfBody.position.set(px, py, 0);
		self.cWorld.add(self.cHfBody);

		console.log("added heightfield to world.");

		self.ox = px;
		self.oy = py;

		console.log('INFORMATION ON TERRAIN ', self.ox + ' + ' + self.oy);

		var tmesh = makeTerrainMeshFromCShape(self.cHfShape);
		tmesh.position.copy(self.cHfBody.position);
		tmesh.quaternion.copy(self.cHfBody.quaternion);
		self.scene.add(tmesh);
		self.mesh_terrain = tmesh;
	}

	function onLoadedHF(img, materials) {
		var x, y, p, a,
			w = img.width,
			h = img.height,
			c = document.createElement('canvas'),
			g = c.getContext('2d');

		c.width = w;
		c.height = h;
		g.drawImage(img, 0, 0, w, h);

		console.log('heightfield bitmap: ' + w + 'x' + h);

		self.hfTileSize = self.hfSize / (w - 1);

		console.log('tile size: ' + self.hfTileSize);

		var hfdata;
		var row;
		var maxHeight = 235.0;
		var minHeight = 100;
		var totalHeight = maxHeight - minHeight;
		if (!CATALOG.landscape01) {
			//  And collect cannon heightfield data in these vars
			hfdata = new Array(h);

			//  Do each height:
			for (y = 0; y < h; ++y) {
				row = new Array(w);
				for (x = 0; x < w; ++x) {
					//p = g.getImageData(y, w - x - 1, 1, 1).data;
					//a = (p[0] + p[1] + p[2]) / (255 + 255 + 255);

					//test
					a = getAverageInArea(g, y, w - x - 1, w, h, .05, 3);

					a = a * totalHeight + minHeight;
					row[x] = a;
				}
				hfdata[y] = row;
			}
		} else {
			hfdata = CATALOG.landscape01;
		}

		//console.log(JSON.stringify(hfdata));

		console.log("creating cannon heightfield...");
		console.log('Height Field Element Size ' + self.hfTileSize);
		self.cHfShape = new CANNON.Heightfield(hfdata, {
			elementSize: self.hfTileSize //, minValue: 0.0, maxValue: maxHeight
		});
		self.cHfBody = new CANNON.Body({
			mass: 0
		});
		self.cHfBody.addShape(self.cHfShape);

		//var w = 100;
		//var h = 100;

		var px = -w * self.cHfShape.elementSize / 2;
		var py = -h * self.cHfShape.elementSize / 2;

		self.cHfBody.position.set(px, py, 0);
		self.cWorld.add(self.cHfBody);

		console.log("added heightfield to world.");

		self.ox = px;
		self.oy = py;

		console.log('INFORMATION ON TERRAIN ', self.ox + ' + ' + self.oy);

		var tmesh = makeTerrainMeshFromCShape(self.cHfShape, materials);
		tmesh.position.copy(self.cHfBody.position);
		tmesh.quaternion.copy(self.cHfBody.quaternion);
		self.scene.add(tmesh);
		self.mesh_terrain = tmesh;

		if (callbackFunc) {
			//debugger;
			callbackFunc();
		}

		function getImageDataAtPoint(context, x, y, w, h) {
			var a = null;
			if (x < 0 || y < 0 || x >= w || y >= h) return null;
			var p = context.getImageData(y, x, 1, 1).data;
			var a = (p[0] + p[1] + p[2]) / (255 + 255 + 255);
			return a;

		}

		function getAverageInArea(context, x, y, w, h, maxDelta, spread) {
			var totalSamples = 0;
			var value = 0;
			var valueAtPoint = getImageDataAtPoint(context, x, y, w, h);

			for (i = -spread; i <= spread; i++) {
				for (j = -spread; j <= spread; j++) {

					var d = getImageDataAtPoint(context, x + i, y + j, w, h);
					if (d != null) {
						var diff = Math.abs(d - valueAtPoint);

						if (diff < maxDelta) {
							if (i == 0 && j == 0) {
								totalSamples += 5;
								value += d * 5;
							} else {
								totalSamples++;
								value += d;
							}
						}
					}
				}
			}
			if (totalSamples == 0) {
				value = getImageDataAtPoint(context, x, y, w, h);
				if (value == null) return 0;
				return value;
			}
			return value / totalSamples;
		}
	}
}

CATALOG.terrain.prototype = Object.create(CATALOG.Actor.prototype);
CATALOG.terrain.prototype.constructor = CATALOG.terrain;