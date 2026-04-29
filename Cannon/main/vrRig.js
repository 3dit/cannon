//vrRig - provides quaternions and positions for stereoscopic cameras for mobile based VR headsets

CATALOG.vrRig = function (options) {

	CATALOG.Actor.call(this);
	var self = this;

	var yawObject;
	var pitchObject;
	var rollObject;
	var lcam = options.lcam;
	var rcam = options.rcam;
	this.lcam = lcam;
	this.rcam = rcam;
	var screenOrientation;
	var alpha;
	var beta;
	var gamma;
	var orient;
	var lcamObject = this.lcamObject = new THREE.Object3D();
	var rcamObject = this.rcamObject = new THREE.Object3D();

	var track_lcam_quaternion = this.track_lcam_quaternion = new THREE.Quaternion();
	var track_rcam_quaternion = this.track_rcam_quaternion = new THREE.Quaternion();

	var track_lcam_position = this.track_lcam_position = new THREE.Vector3();
	var track_rcam_position = this.track_rcam_position = new THREE.Vector3();
	var index = 0;

	init();

	var deviceOrientation = {};

	var enabled = false;

	var parallax = options.parallax;

	var scope = {};

	function getShellGeometry() {
		self.engine.cache.shell = self.engine.cache.shell ? self.engine.cache.shell : {};
		if (!self.engine.cache.shell.cylinderGeom) {
			var cylinderGeom = new THREE.CylinderGeometry(5, 5, 1, 20);
			cylinderGeom.applyMatrix((new THREE.Matrix4()).makeRotationX(Math.PI / 2.0));
			self.engine.cache.shell.cylinderGeom = cylinderGeom;
		}
		return self.engine.cache.shell.cylinderGeom;
	}
	var groundMaterial = new THREE.MeshPhongMaterial({
		ambient: 0x000000,
		color: 0xffffff,
		specular: 0x003ff,
		emissive: 0x333333,
		shininess: 1
	});

	function init() {

		//cylinderGeom = getShellGeometry();
		//var c1 = new THREE.Mesh(cylinderGeom, groundMaterial);
		//var c2 = new THREE.Mesh(cylinderGeom, groundMaterial);
		//var c3 = new THREE.Mesh(cylinderGeom, groundMaterial);
		//yawObject = c1;
		//pitchObject = c2;
		//rollObject = c3;

		yawObject = new THREE.Object3D();
		pitchObject = new THREE.Object3D();
		rollObject = new THREE.Object3D();


		self.engine.scene.add(yawObject);

		yawObject.add(pitchObject);
		pitchObject.add(rollObject);
		rollObject.position.set(0, 0, 0);


		if (!parallax) parallax = 0.01 * 3;

		rollObject.add(lcamObject);
		rollObject.add(rcamObject);

		lcamObject.position.set(0, -parallax / 2, 0);
		rcamObject.position.set(0, parallax / 2, 0);

		self.vrRigObject = yawObject;
	}

	function camLeft() {
		return self.engine.viewManager.viewConfigs[2][0].camera;
	}

	function camRight() {
		return self.engine.viewManager.viewConfigs[2][1].camera;
	}

	function onScreenOrientationChangeEvent(event) {
		screenOrientation = window.orientation || 0;
	}

	function onDeviceOrientationChangeEvent(event) {
		deviceOrientation.alpha = event.alpha;
		deviceOrientation.beta = event.beta;
		deviceOrientation.gamma = event.gamma;
	}

	function setRigOrientation() {

		var _alpha;
		var _beta;
		var _gamma;

		//self.engine.viewManager.monitorData.other = { a: alpha + ' ' + o.position.y + ' ' + o.position.z};
		_gamma = THREE.Math.degToRad(gamma);
		//strange case of gamma
		if (gamma > 0) {
			_alpha = THREE.Math.degToRad(alpha - 180);
			_beta = THREE.Math.degToRad(beta);
			_gamma = THREE.Math.degToRad(180 - gamma - 180);
		} else {
			_alpha = THREE.Math.degToRad(alpha);
			_beta = THREE.Math.degToRad(-(beta + 180));
			_gamma = THREE.Math.degToRad(180 - gamma);
		}
		//if(gamma > 0) {
		//    _alpha = THREE.Math.degToRad(alpha);
		//    _beta = THREE.Math.degToRad(beta + 180);
		//    _gamma = THREE.Math.degToRad(gamma - 180);
		//} else {
		//    _alpha = THREE.Math.degToRad(alpha - 180);
		//    _beta = THREE.Math.degToRad(-beta);
		//    _gamma = THREE.Math.degToRad(gamma);
		//}

		yawObject.quaternion.setFromAxisAngle(new THREE.Vector3(0, 0, 1), _alpha);
		pitchObject.quaternion.setFromAxisAngle(new THREE.Vector3(0, 1, 0), _beta);
		rollObject.quaternion.setFromAxisAngle(new THREE.Vector3(1, 0, 0), _gamma);

	}

	this.connect = function () {

		onScreenOrientationChangeEvent(); // run once on load

		window.addEventListener('orientationchange', onScreenOrientationChangeEvent, false);
		window.addEventListener('deviceorientation', onDeviceOrientationChangeEvent, false);

		enabled = true;

	};

	this.disconnect = function () {

		window.removeEventListener('orientationchange', onScreenOrientationChangeEvent, false);
		window.removeEventListener('deviceorientation', onDeviceOrientationChangeEvent, false);

		enabled = false;

	};

	this.update = function () {

		if (enabled === false) return;

		//if (deviceOrientation.alpha == null) {
		//    self.engine.mobileMode = false;
		//    if (!self.engine.warnedAlreadyOfMobileDropOut) {
		//        console.warn('DROPPING OUT OF MOBILE MODE FOR ORIENTATION TRACKING');
		//        self.engine.warnedAlreadyOfMobileDropOut = true;
		//    }
		//}

		if (self.engine.mobileMode) {
			alpha = deviceOrientation.alpha ? deviceOrientation.alpha : 0;
			beta = deviceOrientation.beta ? deviceOrientation.beta : 0;
			gamma = deviceOrientation.gamma ? deviceOrientation.gamma : 0;
			orient = screenOrientation ? screenOrientation : 0;
			//var q = alpha + ' ' + beta + ' ' + gamma + ' ' + ' ' + orient + ' ' + index++;
			//self.engine.viewManager.monitorData.other2 = { o2: 'MD ' + q };
		} else {
			alpha = THREE.Math.degToRad(self.engine.settings.alpha);
			beta = -THREE.Math.degToRad(self.engine.settings.beta);
			gamma = THREE.Math.degToRad(self.engine.settings.gamma);
			orient = -90;
		}

		setRigOrientation();

		yawObject.updateMatrixWorld();
		pitchObject.updateMatrixWorld();
		rollObject.updateMatrixWorld();
		lcamObject.updateMatrixWorld();
		rcamObject.updateMatrixWorld();

		track_lcam_position.copy(lcamObject.position);
		track_rcam_position.copy(rcamObject.position);
		lcamObject.localToWorld(track_lcam_position);
		rcamObject.localToWorld(track_rcam_position);

		var t = new THREE.Vector3();
		var q = new THREE.Quaternion();
		var s = new THREE.Vector3();

		rcamObject.matrixWorld.decompose(t, q, s);

		track_lcam_quaternion.copy(q);
		track_rcam_quaternion.copy(q);
	};

	this.dispose = function () {

		this.disconnect();

	};

	this.connect();
};


CATALOG.vrRig.prototype = Object.create(CATALOG.Actor.prototype);
CATALOG.vrRig.prototype.constructor = CATALOG.vrRig;