/**
 * @author zz85 / https://github.com/zz85
 *
 * Based on "A Practical Analytic Model for Daylight"
 * aka The Preetham Model, the de facto standard analytic skydome model
 * http://www.cs.utah.edu/~shirley/papers/sunsky/sunsky.pdf
 *
 * First implemented by Simon Wallner
 * http://www.simonwallner.at/projects/atmospheric-scattering
 *
 * Improved by Martin Upitis
 * http://blenderartists.org/forum/showthread.php?245954-preethams-sky-impementation-HDR
 *
 * Three.js integration by zz85 http://twitter.com/blurspline
*/

THREE.ShaderLib['sky'] = {

	uniforms: {

		luminance: { type: "f", value: 1 },
		turbidity: { type: "f", value: 2 },
		reileigh: { type: "f", value: 1 },
		mieCoefficient: { type: "f", value: 0.005 },
		mieDirectionalG: { type: "f", value: 0.8 },
		sunPosition: { type: "v3", value: new THREE.Vector3() }

	},

	vertexShader: `
varying vec3 vWorldPosition;

void main() {

vec4 worldPosition = modelMatrix * vec4( position, 1.0 );
vWorldPosition = worldPosition.xyz;

float deg90 = 3.141596 / 2.0;
float ry = 0.0;
float rz = 0.0;
float rx = 0.0;
float sx = sin(rx);
float cx = cos(rx);
float sy = sin(ry);
float cy = cos(ry);
float sz = sin(rz);
float cz = cos(rz);
mat4 mx = mat4(1.0,0.0,0.0,0.0,0.0,cx,-sx,0.0,0.0,sx,cx,0.0,0.0,0.0,0.0,1.0);
mat4 my = mat4(cy,0.0,-sy,0.0,0.0,1.0,0.0,0.0,sy,0.0,cy,0.0,0.0,0.0,0.0,1.0);
mat4 mz = mat4(cz,sz,0.0,0.0,-sz,cz,0.0,0.0,0.0,0.0,1.0,0.0,0.0,0.0,0.0,1.0);

mat3 rotMVM = mat3(modelViewMatrix[0].xyz, modelViewMatrix[1].xyz, modelViewMatrix[2].xyz);
gl_Position = projectionMatrix * vec4(rotMVM * (mx * vec4(position, 1.0)).xyz, 1.0);

}
`,

	fragmentShader: `
uniform sampler2D skySampler;
uniform vec3 sunPosition;
varying vec3 vWorldPosition;

vec3 cameraPos = vec3(0., 0., 0.);
// uniform sampler2D sDiffuse;
// const float turbidity = 10.0; //
// const float reileigh = 2.; //
// const float luminance = 1.0; //
// const float mieCoefficient = 0.005;
// const float mieDirectionalG = 0.8;

uniform float luminance;
uniform float turbidity;
uniform float reileigh;
uniform float mieCoefficient;
uniform float mieDirectionalG;

vec3 sunDirection = normalize(sunPosition);
float reileighCoefficient = reileigh;

// constants for atmospheric scattering
const float e = 2.71828182845904523536028747135266249775724709369995957;
const float pi = 3.141592653589793238462643383279502884197169;

const float n = 1.0003; // refractive index of air
const float N = 2.545E25; // number of molecules per unit volume for air at
// 288.15K and 1013mb (sea level -45 celsius)
const float pn = 0.035;	// depolatization factor for standard air

// wavelength of used primaries, according to preetham
const vec3 lambda = vec3(680E-9, 550E-9, 450E-9);

// mie stuff
// K coefficient for the primaries
const vec3 K = vec3(0.686, 0.678, 0.666);
const float v = 4.0;

// optical length at zenith for molecules
const float rayleighZenithLength = 8.4E3;
const float mieZenithLength = 1.25E3;
const vec3 up = vec3(0.0, 1.0, 0.0);

const float EE = 1000.0;
const float sunAngularDiameterCos = 0.999956676946448443553574619906976478926848692873900859324;
// 66 arc seconds -> degrees, and the cosine of that

// earth shadow hack
const float cutoffAngle = pi/1.95;
const float steepness = 1.5;


vec3 totalRayleigh(vec3 lambda)
{
return (8.0 * pow(pi, 3.0) * pow(pow(n, 2.0) - 1.0, 2.0) * (6.0 + 3.0 * pn)) / (3.0 * N * pow(lambda, vec3(4.0)) * (6.0 - 7.0 * pn));
}

// see http://blenderartists.org/forum/showthread.php?321110-Shaders-and-Skybox-madness
// A simplied version of the total Reayleigh scattering to works on browsers that use ANGLE
vec3 simplifiedRayleigh()
{
return 0.0005 / vec3(94, 40, 18);
// return 0.00054532832366 / (3.0 * 2.545E25 * pow(vec3(680E-9, 550E-9, 450E-9), vec3(4.0)) * 6.245);
}

float rayleighPhase(float cosTheta)
{
return (3.0 / (16.0*pi)) * (1.0 + pow(cosTheta, 2.0));
//	return (1.0 / (3.0*pi)) * (1.0 + pow(cosTheta, 2.0));
//	return (3.0 / 4.0) * (1.0 + pow(cosTheta, 2.0));
}

vec3 totalMie(vec3 lambda, vec3 K, float T)
{
float c = (0.2 * T ) * 10E-18;
return 0.434 * c * pi * pow((2.0 * pi) / lambda, vec3(v - 2.0)) * K;
}

float hgPhase(float cosTheta, float g)
{
return (1.0 / (4.0*pi)) * ((1.0 - pow(g, 2.0)) / pow(1.0 - 2.0*g*cosTheta + pow(g, 2.0), 1.5));
}

float sunIntensity(float zenithAngleCos)
{
return EE * max(0.0, 1.0 - exp(-((cutoffAngle - acos(zenithAngleCos))/steepness)));
}

// float logLuminance(vec3 c)
// {
// 	return log(c.r * 0.2126 + c.g * 0.7152 + c.b * 0.0722);
// }

// Filmic ToneMapping http://filmicgames.com/archives/75
float A = 0.15;
float B = 0.50;
float C = 0.10;
float D = 0.20;
float E = 0.02;
float F = 0.30;
float W = 1000.0;

vec3 Uncharted2Tonemap(vec3 x)
{
return ((x*(A*x+C*B)+D*E)/(x*(A*x+B)+D*F))-E/F;
}


void main()
{
float sunfade = 1.0-clamp(1.0-exp((sunPosition.y/450000.0)),0.0,1.0);

// luminance =  1.0 ;// vWorldPosition.y / 450000. + 0.5; //sunPosition.y / 450000. * 1. + 0.5;

// gl_FragColor = vec4(sunfade, sunfade, sunfade, 1.0);

reileighCoefficient = reileighCoefficient - (1.0* (1.0-sunfade));

float sunE = sunIntensity(dot(sunDirection, up));

// extinction (absorbtion + out scattering)
// rayleigh coefficients

// vec3 betaR = totalRayleigh(lambda) * reileighCoefficient;
vec3 betaR = simplifiedRayleigh() * reileighCoefficient;

// mie coefficients
vec3 betaM = totalMie(lambda, K, turbidity) * mieCoefficient;

// optical length
// cutoff angle at 90 to avoid singularity in next formula.
float zenithAngle = acos(max(0.0, dot(up, normalize(vWorldPosition - cameraPos))));
float sR = rayleighZenithLength / (cos(zenithAngle) + 0.15 * pow(93.885 - ((zenithAngle * 180.0) / pi), -1.253));
float sM = mieZenithLength / (cos(zenithAngle) + 0.15 * pow(93.885 - ((zenithAngle * 180.0) / pi), -1.253));



// combined extinction factor
vec3 Fex = exp(-(betaR * sR + betaM * sM));

// in scattering
float cosTheta = dot(normalize(vWorldPosition - cameraPos), sunDirection);

float rPhase = rayleighPhase(cosTheta*0.5+0.5);
vec3 betaRTheta = betaR * rPhase;

float mPhase = hgPhase(cosTheta, mieDirectionalG);
vec3 betaMTheta = betaM * mPhase;


vec3 Lin = pow(sunE * ((betaRTheta + betaMTheta) / (betaR + betaM)) * (1.0 - Fex),vec3(1.5));
Lin *= mix(vec3(1.0),pow(sunE * ((betaRTheta + betaMTheta) / (betaR + betaM)) * Fex,vec3(1.0/2.0)),clamp(pow(1.0-dot(up, sunDirection),5.0),0.0,1.0));

//nightsky
vec3 direction = normalize(vWorldPosition - cameraPos);
float theta = acos(direction.y); // elevation --> y-axis, [-pi/2, pi/2]
float phi = atan(direction.z, direction.x); // azimuth --> x-axis [-pi/2, pi/2]
vec2 uv = vec2(phi, theta) / vec2(2.0*pi, pi) + vec2(0.5, 0.0);
// vec3 L0 = texture2D(skySampler, uv).rgb+0.1 * Fex;
vec3 L0 = vec3(0.1) * Fex;

// composition + solar disc
//if (cosTheta > sunAngularDiameterCos)
float sundisk = smoothstep(sunAngularDiameterCos,sunAngularDiameterCos+0.00002,cosTheta);
// if (normalize(vWorldPosition - cameraPos).y>0.0)
L0 += (sunE * 19000.0 * Fex)*sundisk;


vec3 whiteScale = 1.0/Uncharted2Tonemap(vec3(W));

vec3 texColor = (Lin+L0);
texColor *= 0.04 ;
texColor += vec3(0.0,0.001,0.0025)*0.3;

float g_fMaxLuminance = 1.0;
float fLumScaled = 0.1 / luminance;
float fLumCompressed = (fLumScaled * (1.0 + (fLumScaled / (g_fMaxLuminance * g_fMaxLuminance)))) / (1.0 + fLumScaled);

float ExposureBias = fLumCompressed;

vec3 curr = Uncharted2Tonemap((log2(2.0/pow(luminance,4.0)))*texColor);
vec3 color = curr*whiteScale;

vec3 retColor = pow(color,vec3(1.0/(1.2+(1.2*sunfade))));


gl_FragColor.rgb = retColor;

gl_FragColor.a = 1.0;
}
`

};

THREE.ShaderLib['skyrotated'] = {

	uniforms: {

		luminance: { type: "f", value: 1 },
		turbidity: { type: "f", value: 2 },
		reileigh: { type: "f", value: 1 },
		mieCoefficient: { type: "f", value: 0.005 },
		mieDirectionalG: { type: "f", value: 0.8 },
		sunPosition: { type: "v3", value: new THREE.Vector3() }

	},

	vertexShader: `
varying vec3 vWorldPosition;

void main() {

const float pi = 3.141592653589793238462643383279502884197169;

vec4 worldPosition = modelMatrix * vec4( position, 1.0 );
vWorldPosition = worldPosition.xyz;
float deg90 = pi / 2.0;
float ry = 0.0;
float rz = 0.0;
float rx = -deg90;
float sx = sin(rx);
float cx = cos(rx);
//float sy = sin(ry);
//float cy = cos(ry);
//float sz = sin(rz);
//float cz = cos(rz);
mat4 mx = mat4(1.0,0.0,0.0,0.0,0.0,cx,-sx,0.0,0.0,sx,cx,0.0,0.0,0.0,0.0,1.0);
//mat4 my = mat4(cy,0.0,-sy,0.0,0.0,1.0,0.0,0.0,sy,0.0,cy,0.0,0.0,0.0,0.0,1.0);
//mat4 mz = mat4(cz,sz,0.0,0.0,-sz,cz,0.0,0.0,0.0,0.0,1.0,0.0,0.0,0.0,0.0,1.0);

mat3 rotMVM = mat3(modelViewMatrix[0].xyz, modelViewMatrix[1].xyz, modelViewMatrix[2].xyz);
gl_Position = projectionMatrix * vec4(rotMVM * (mx * vec4(position, 1.0)).xyz, 1.0);

}
`,

	fragmentShader: `
uniform sampler2D skySampler;
uniform vec3 sunPosition;
varying vec3 vWorldPosition;

vec3 cameraPos = vec3(0., 0., 0.);
// uniform sampler2D sDiffuse;
// const float turbidity = 10.0; //
// const float reileigh = 2.; //
// const float luminance = 1.0; //
// const float mieCoefficient = 0.005;
// const float mieDirectionalG = 0.8;

uniform float luminance;
uniform float turbidity;
uniform float reileigh;
uniform float mieCoefficient;
uniform float mieDirectionalG;

//vec3 sunDirection = normalize(sunPosition);
//float reileighCoefficient = reileigh;

// constants for atmospheric scattering
const float e = 2.71828182845904523536028747135266249775724709369995957;
const float pi = 3.141592653589793238462643383279502884197169;

const float n = 1.0003; // refractive index of air
const float N = 2.545E25; // number of molecules per unit volume for air at
// 288.15K and 1013mb (sea level -45 celsius)
const float pn = 0.035;	// depolatization factor for standard air

// wavelength of used primaries, according to preetham
const vec3 lambda = vec3(680E-9, 550E-9, 450E-9);

// mie stuff
// K coefficient for the primaries
const vec3 K = vec3(0.686, 0.678, 0.666);
const float v = 4.0;

// optical length at zenith for molecules
const float rayleighZenithLength = 8.4E3;
const float mieZenithLength = 1.25E3;
const vec3 up = vec3(0.0, 1.0, 0.0);

const float EE = 1000.0;
const float sunAngularDiameterCos = 0.999956676946448443553574619906976478926848692873900859324;
// 66 arc seconds -> degrees, and the cosine of that

// earth shadow hack
const float cutoffAngle = pi/1.95;
const float steepness = 1.5;


vec3 totalRayleigh(vec3 lambda)
{
return (8.0 * pow(pi, 3.0) * pow(pow(n, 2.0) - 1.0, 2.0) * (6.0 + 3.0 * pn)) / (3.0 * N * pow(lambda, vec3(4.0)) * (6.0 - 7.0 * pn));
}

// see http://blenderartists.org/forum/showthread.php?321110-Shaders-and-Skybox-madness
// A simplied version of the total Reayleigh scattering to works on browsers that use ANGLE
vec3 simplifiedRayleigh()
{
return 0.0005 / vec3(94, 40, 18);
// return 0.00054532832366 / (3.0 * 2.545E25 * pow(vec3(680E-9, 550E-9, 450E-9), vec3(4.0)) * 6.245);
}

float rayleighPhase(float cosTheta)
{
return (3.0 / (16.0*pi)) * (1.0 + pow(cosTheta, 2.0));
//	return (1.0 / (3.0*pi)) * (1.0 + pow(cosTheta, 2.0));
//	return (3.0 / 4.0) * (1.0 + pow(cosTheta, 2.0));
}

vec3 totalMie(vec3 lambda, vec3 K, float T)
{
float c = (0.2 * T ) * 10E-18;
return 0.434 * c * pi * pow((2.0 * pi) / lambda, vec3(v - 2.0)) * K;
}

float hgPhase(float cosTheta, float g)
{
return (1.0 / (4.0*pi)) * ((1.0 - pow(g, 2.0)) / pow(1.0 - 2.0*g*cosTheta + pow(g, 2.0), 1.5));
}

float sunIntensity(float zenithAngleCos)
{
return EE * max(0.0, 1.0 - exp(-((cutoffAngle - acos(zenithAngleCos))/steepness)));
}

// float logLuminance(vec3 c)
// {
// 	return log(c.r * 0.2126 + c.g * 0.7152 + c.b * 0.0722);
// }

// Filmic ToneMapping http://filmicgames.com/archives/75
float A = 0.15;
float B = 0.50;
float C = 0.10;
float D = 0.20;
float E = 0.02;
float F = 0.30;
float W = 1000.0;

vec3 Uncharted2Tonemap(vec3 x)
{
return ((x*(A*x+C*B)+D*E)/(x*(A*x+B)+D*F))-E/F;
}


void main()
{
vec3 sunDirection = normalize(sunPosition);
float reileighCoefficient = reileigh;
float sunfade = 1.0-clamp(1.0-exp((sunPosition.y/450000.0)),0.0,1.0);

// luminance =  1.0 ;// vWorldPosition.y / 450000. + 0.5; //sunPosition.y / 450000. * 1. + 0.5;

// gl_FragColor = vec4(sunfade, sunfade, sunfade, 1.0);

reileighCoefficient = reileighCoefficient - (1.0* (1.0-sunfade));

float sunE = sunIntensity(dot(sunDirection, up));

// extinction (absorbtion + out scattering)
// rayleigh coefficients

// vec3 betaR = totalRayleigh(lambda) * reileighCoefficient;
vec3 betaR = simplifiedRayleigh() * reileighCoefficient;

// mie coefficients
vec3 betaM = totalMie(lambda, K, turbidity) * mieCoefficient;

// optical length
// cutoff angle at 90 to avoid singularity in next formula.
float zenithAngle = acos(max(0.0, dot(up, normalize(vWorldPosition - cameraPos))));
float sR = rayleighZenithLength / (cos(zenithAngle) + 0.15 * pow(93.885 - ((zenithAngle * 180.0) / pi), -1.253));
float sM = mieZenithLength / (cos(zenithAngle) + 0.15 * pow(93.885 - ((zenithAngle * 180.0) / pi), -1.253));



// combined extinction factor
vec3 Fex = exp(-(betaR * sR + betaM * sM));

// in scattering
float cosTheta = dot(normalize(vWorldPosition - cameraPos), sunDirection);

float rPhase = rayleighPhase(cosTheta*0.5+0.5);
vec3 betaRTheta = betaR * rPhase;

float mPhase = hgPhase(cosTheta, mieDirectionalG);
vec3 betaMTheta = betaM * mPhase;


vec3 Lin = pow(sunE * ((betaRTheta + betaMTheta) / (betaR + betaM)) * (1.0 - Fex),vec3(1.5));
Lin *= mix(vec3(1.0),pow(sunE * ((betaRTheta + betaMTheta) / (betaR + betaM)) * Fex,vec3(1.0/2.0)),clamp(pow(1.0-dot(up, sunDirection),5.0),0.0,1.0));

//nightsky
vec3 direction = normalize(vWorldPosition - cameraPos);
float theta = acos(direction.y); // elevation --> y-axis, [-pi/2, pi/2]
float phi = atan(direction.z, direction.x); // azimuth --> x-axis [-pi/2, pi/2]
vec2 uv = vec2(phi, theta) / vec2(2.0*pi, pi) + vec2(0.5, 0.0);
//vec3 L0 = texture2D(skySampler, uv).rgb+0.1 * Fex;
vec3 L0 = vec3(0.1) * Fex;

// composition + solar disc
//if (cosTheta > sunAngularDiameterCos)
float sundisk = smoothstep(sunAngularDiameterCos,sunAngularDiameterCos+0.00002,cosTheta);
// if (normalize(vWorldPosition - cameraPos).y>0.0)
L0 += (sunE * 19000.0 * Fex)*sundisk;


vec3 whiteScale = 1.0/Uncharted2Tonemap(vec3(W));

vec3 texColor = (Lin+L0);
texColor *= 0.04 ;
texColor += vec3(0.0,0.001,0.0025)*0.3;

float g_fMaxLuminance = 1.0;
float fLumScaled = 0.1 / luminance;
float fLumCompressed = (fLumScaled * (1.0 + (fLumScaled / (g_fMaxLuminance * g_fMaxLuminance)))) / (1.0 + fLumScaled);

float ExposureBias = fLumCompressed;

vec3 curr = Uncharted2Tonemap((log2(2.0/pow(luminance,4.0)))*texColor);
vec3 color = curr*whiteScale;

vec3 retColor = pow(color,vec3(1.0/(1.2+(1.2*sunfade))));


gl_FragColor.rgb = retColor;

gl_FragColor.a = 1.0;
}
`

};


THREE.ShaderLib['skyrotated_with_stars'] = {

	uniforms: {

		luminance: { type: "f", value: 1 },
		turbidity: { type: "f", value: 2 },
		reileigh: { type: "f", value: 1 },
		mieCoefficient: { type: "f", value: 0.005 },
		mieDirectionalG: { type: "f", value: 0.8 },
		sunPosition: { type: "v3", value: new THREE.Vector3() },
		time: { type: "f", value: 0 }

	},

	vertexShader: `
varying vec3 vWorldPosition;

void main() {

const float pi = 3.141592653589793238462643383279502884197169;

vec4 worldPosition = modelMatrix * vec4( position, 1.0 );
vWorldPosition = worldPosition.xyz;
float deg90 = pi / 2.0;
float ry = 0.0;
float rz = 0.0;
float rx = -deg90;
float sx = sin(rx);
float cx = cos(rx);
//float sy = sin(ry);
//float cy = cos(ry);
//float sz = sin(rz);
//float cz = cos(rz);
mat4 mx = mat4(1.0,0.0,0.0,0.0,0.0,cx,-sx,0.0,0.0,sx,cx,0.0,0.0,0.0,0.0,1.0);
//mat4 my = mat4(cy,0.0,-sy,0.0,0.0,1.0,0.0,0.0,sy,0.0,cy,0.0,0.0,0.0,0.0,1.0);
//mat4 mz = mat4(cz,sz,0.0,0.0,-sz,cz,0.0,0.0,0.0,0.0,1.0,0.0,0.0,0.0,0.0,1.0);

mat3 rotMVM = mat3(modelViewMatrix[0].xyz, modelViewMatrix[1].xyz, modelViewMatrix[2].xyz);
gl_Position = projectionMatrix * vec4(rotMVM * (mx * vec4(position, 1.0)).xyz, 1.0);

}
`,

	fragmentShader: `
uniform vec2 resolution;
uniform float time;
uniform sampler2D skySampler;
uniform vec3 sunPosition;
varying vec3 vWorldPosition;

vec3 cameraPos = vec3(0., 0., 0.);
// uniform sampler2D sDiffuse;
// const float turbidity = 10.0; //
// const float reileigh = 2.; //
// const float luminance = 1.0; //
// const float mieCoefficient = 0.005;
// const float mieDirectionalG = 0.8;

uniform float luminance;
uniform float turbidity;
uniform float reileigh;
uniform float mieCoefficient;
uniform float mieDirectionalG;

//vec3 sunDirection = normalize(sunPosition);
//float reileighCoefficient = reileigh;

// constants for atmospheric scattering
const float e = 2.71828182845904523536028747135266249775724709369995957;
const float pi = 3.141592653589793238462643383279502884197169;

const float n = 1.0003; // refractive index of air
const float N = 2.545E25; // number of molecules per unit volume for air at
// 288.15K and 1013mb (sea level -45 celsius)
const float pn = 0.035;	// depolatization factor for standard air

// wavelength of used primaries, according to preetham
const vec3 lambda = vec3(680E-9, 550E-9, 450E-9);

// mie stuff
// K coefficient for the primaries
const vec3 K = vec3(0.686, 0.678, 0.666);
const float v = 4.0;

// optical length at zenith for molecules
const float rayleighZenithLength = 8.4E3;
const float mieZenithLength = 1.25E3;
const vec3 up = vec3(0.0, 1.0, 0.0);

const float EE = 1000.0;
const float sunAngularDiameterCos = 0.999956676946448443553574619906976478926848692873900859324;
// 66 arc seconds -> degrees, and the cosine of that

// earth shadow hack
const float cutoffAngle = pi/1.95;
const float steepness = 1.5;


vec3 totalRayleigh(vec3 lambda)
{
return (8.0 * pow(pi, 3.0) * pow(pow(n, 2.0) - 1.0, 2.0) * (6.0 + 3.0 * pn)) / (3.0 * N * pow(lambda, vec3(4.0)) * (6.0 - 7.0 * pn));
}

// see http://blenderartists.org/forum/showthread.php?321110-Shaders-and-Skybox-madness
// A simplied version of the total Reayleigh scattering to works on browsers that use ANGLE
vec3 simplifiedRayleigh()
{
return 0.0005 / vec3(94, 40, 18);
// return 0.00054532832366 / (3.0 * 2.545E25 * pow(vec3(680E-9, 550E-9, 450E-9), vec3(4.0)) * 6.245);
}

float rayleighPhase(float cosTheta)
{
return (3.0 / (16.0*pi)) * (1.0 + pow(cosTheta, 2.0));
//	return (1.0 / (3.0*pi)) * (1.0 + pow(cosTheta, 2.0));
//	return (3.0 / 4.0) * (1.0 + pow(cosTheta, 2.0));
}

vec3 totalMie(vec3 lambda, vec3 K, float T)
{
float c = (0.2 * T ) * 10E-18;
return 0.434 * c * pi * pow((2.0 * pi) / lambda, vec3(v - 2.0)) * K;
}

float hgPhase(float cosTheta, float g)
{
return (1.0 / (4.0*pi)) * ((1.0 - pow(g, 2.0)) / pow(1.0 - 2.0*g*cosTheta + pow(g, 2.0), 1.5));
}

float sunIntensity(float zenithAngleCos)
{
return EE * max(0.0, 1.0 - exp(-((cutoffAngle - acos(zenithAngleCos))/steepness)));
}

// float logLuminance(vec3 c)
// {
// 	return log(c.r * 0.2126 + c.g * 0.7152 + c.b * 0.0722);
// }

// Filmic ToneMapping http://filmicgames.com/archives/75
float A = 0.15;
float B = 0.50;
float C = 0.10;
float D = 0.20;
float E = 0.02;
float F = 0.30;
float W = 1000.0;

vec3 Uncharted2Tonemap(vec3 x)
{
return ((x*(A*x+C*B)+D*E)/(x*(A*x+B)+D*F))-E/F;
}

//STAR FUNCTIONS
// 3-channel hash from a 3D key. Per-cell-per-face stable random values.
vec3 hash33(vec3 p) {
	p = vec3(dot(p, vec3(127.1, 311.7,  74.7)),
	         dot(p, vec3(269.5, 183.3, 246.1)),
	         dot(p, vec3(113.5, 271.9, 124.6)));
	return fract(sin(p) * 43758.5453123);
}

// Project a unit view direction onto the dominant cube face. Cube-face cells have
// roughly uniform solid angle (~3:1 max anisotropy) — vastly better than lat/lon,
// which collapses to zero arc at the poles and produces elliptical stars.
// Returns the in-face uv (~[-1,1]) and a unique faceID so each face seeds different stars.
void cubeProject(vec3 dir, out vec2 faceUV, out float faceID) {
	vec3 ad = abs(dir);
	if (ad.x >= ad.y && ad.x >= ad.z) {
		faceUV = vec2(-sign(dir.x) * dir.z, dir.y) / ad.x;
		faceID = dir.x > 0.0 ? 0.0 : 1.0;
	} else if (ad.y >= ad.z) {
		faceUV = vec2(dir.x, sign(dir.y) * dir.z) / ad.y;
		faceID = dir.y > 0.0 ? 2.0 : 3.0;
	} else {
		faceUV = vec2(sign(dir.z) * dir.x, dir.y) / ad.z;
		faceID = dir.z > 0.0 ? 4.0 : 5.0;
	}
}

// Render the star contribution for this view direction.
// Profile: tight Gaussian core + soft halo + 4-point diffraction spikes.
// Magnitude follows a power law so most stars are dim and bright stars are rare.
// Color temperature varies (cool blue / white / warm amber) like real stellar classes.
vec3 starField(vec3 dir, float t) {
	vec2 fuv;
	float faceID;
	cubeProject(dir, fuv, faceID);

	const float scale = 70.0;
	vec2 cellUV = fuv * scale;
	vec2 cell   = floor(cellUV);
	vec2 frac   = cellUV - cell;

	// Two independent hash draws per cell — h for existence/position/color, m for magnitude.
	vec3 h = hash33(vec3(cell, faceID * 17.0));
	float m = hash33(vec3(cell + 13.7, faceID * 31.0)).x;

	float density = 0.22;
	if (h.x > density) return vec3(0.0);

	// Sub-cell position kept well inside the cell so the star + its spike footprint
	// don't clip across cell boundaries.
	vec2 starPos = vec2(0.3) + 0.4 * h.yz;
	vec2 d = frac - starPos;
	float dist = length(d);

	// Magnitude: power law — most stars dim, rare bright ones.
	float mag = pow(m, 5.0);

	// Stellar color (B–V index analogue): cool=blue, mid=white, warm=amber.
	vec3 cool = vec3(0.65, 0.80, 1.00);
	vec3 mid  = vec3(1.00, 1.00, 0.96);
	vec3 warm = vec3(1.00, 0.78, 0.55);
	vec3 starCol = mix(mid, cool, smoothstep(0.55, 1.0, h.z));
	starCol      = mix(starCol, warm, smoothstep(0.45, 0.0, h.z));

	// Per-star twinkle — phase from hash so neighbours don't pulse in sync.
	float twk = 0.78 + 0.22 * sin(t * (0.6 + h.z * 1.2) + h.y * 6.28318);

	// Bright Gaussian core — size scales gently with magnitude.
	float coreSize = 0.022 + 0.045 * mag;
	float core = exp(-(dist * dist) / (coreSize * coreSize));

	// Soft halo / airy disk approximation.
	float halo = exp(-dist * 9.5) * 0.22;

	// Diffraction spikes (4-point cross). Strongly weighted toward bright stars,
	// kept short enough (high falloff along the bar's length) that they don't
	// extend past the cell boundary and cause edge artifacts.
	float spikeMag = pow(mag, 1.4);
	float ax = abs(d.x), ay = abs(d.y);
	float spikeH = exp(-ay * 280.0) * exp(-ax * 11.0);
	float spikeV = exp(-ax * 280.0) * exp(-ay * 11.0);
	float spikes = (spikeH + spikeV) * spikeMag * 0.55;

	float intensity = (core + halo + spikes) * (0.25 + 1.75 * mag) * twk;
	return starCol * intensity;
}


void main()
{
// Direction from camera into the sky sphere — drives both stars and sky scattering.
// vWorldPosition is the sky mesh vertex in world space; since cameraPos is vec3(0),
// normalize(vWorldPosition) is the view direction and correctly tracks camera yaw/pitch.
vec3 direction = normalize(vWorldPosition - cameraPos);
float theta = acos(direction.y); // elevation, [-pi/2, pi/2]
float phi = atan(direction.z, direction.x); // azimuth, [-pi, pi]
vec2 dirUV = vec2(phi, theta) / vec2(2.0*pi, pi) + vec2(0.5, 0.0);

//===STARS======
// Sample stars in cube-face cell space (uniform area, no polar distortion → round stars).
vec3 starRGB = starField(direction, time);



vec3 sunDirection = normalize(sunPosition);
float reileighCoefficient = reileigh;
float sunfade = 1.0-clamp(1.0-exp((sunPosition.y/450000.0)),0.0,1.0);

// luminance =  1.0 ;// vWorldPosition.y / 450000. + 0.5; //sunPosition.y / 450000. * 1. + 0.5;

// gl_FragColor = vec4(sunfade, sunfade, sunfade, 1.0);

reileighCoefficient = reileighCoefficient - (1.0* (1.0-sunfade));

float sunE = sunIntensity(dot(sunDirection, up));

// extinction (absorbtion + out scattering)
// rayleigh coefficients

// vec3 betaR = totalRayleigh(lambda) * reileighCoefficient;
vec3 betaR = simplifiedRayleigh() * reileighCoefficient;

// mie coefficients
vec3 betaM = totalMie(lambda, K, turbidity) * mieCoefficient;

// optical length
// cutoff angle at 90 to avoid singularity in next formula.
float zenithAngle = acos(max(0.0, dot(up, direction)));
float sR = rayleighZenithLength / (cos(zenithAngle) + 0.15 * pow(93.885 - ((zenithAngle * 180.0) / pi), -1.253));
float sM = mieZenithLength / (cos(zenithAngle) + 0.15 * pow(93.885 - ((zenithAngle * 180.0) / pi), -1.253));



// combined extinction factor
vec3 Fex = exp(-(betaR * sR + betaM * sM));

// in scattering
float cosTheta = dot(direction, sunDirection);

float rPhase = rayleighPhase(cosTheta*0.5+0.5);
vec3 betaRTheta = betaR * rPhase;

float mPhase = hgPhase(cosTheta, mieDirectionalG);
vec3 betaMTheta = betaM * mPhase;


vec3 Lin = pow(sunE * ((betaRTheta + betaMTheta) / (betaR + betaM)) * (1.0 - Fex),vec3(1.5));
Lin *= mix(vec3(1.0),pow(sunE * ((betaRTheta + betaMTheta) / (betaR + betaM)) * Fex,vec3(1.0/2.0)),clamp(pow(1.0-dot(up, sunDirection),5.0),0.0,1.0));

//nightsky
vec2 uv = dirUV;
//vec3 L0 = texture2D(skySampler, uv).rgb+0.1 * Fex;
vec3 L0 = vec3(0.1) * Fex;

// composition + solar disc
//if (cosTheta > sunAngularDiameterCos)
float sundisk = smoothstep(sunAngularDiameterCos,sunAngularDiameterCos+0.00002,cosTheta);
// if (normalize(vWorldPosition - cameraPos).y>0.0)
L0 += (sunE * 19000.0 * Fex)*sundisk;


vec3 whiteScale = 1.0/Uncharted2Tonemap(vec3(W));

vec3 texColor = (Lin+L0);
texColor *= 0.04 ;
texColor += vec3(0.0,0.001,0.0025)*0.3;

float g_fMaxLuminance = 1.0;
float fLumScaled = 0.1 / luminance;
float fLumCompressed = (fLumScaled * (1.0 + (fLumScaled / (g_fMaxLuminance * g_fMaxLuminance)))) / (1.0 + fLumScaled);

float ExposureBias = fLumCompressed;

vec3 curr = Uncharted2Tonemap((log2(2.0/pow(luminance,4.0)))*texColor);
vec3 color = curr*whiteScale;

vec3 retColor = pow(color,vec3(1.0/(1.2+(1.2*sunfade))));

// Stars blend additively, attenuated by sky brightness (so they fade out at dawn) and
// by proximity to the sun (so they don't bleed through the solar disc / glare lobe).
float skyLum = dot(retColor, vec3(0.299, 0.587, 0.114));
float starVis = 1.0 - smoothstep(0.04, 0.35, skyLum);
starVis *= 1.0 - smoothstep(0.985, 0.9995, max(0.0, cosTheta));
gl_FragColor = vec4(retColor + starRGB * starVis, 1.0);
}
`

};

THREE.Sky = function () {

	var skyShader = THREE.ShaderLib["skyrotated_with_stars"];
	var skyUniforms = THREE.UniformsUtils.clone(skyShader.uniforms);

	var skyMat = new THREE.ShaderMaterial({
		fragmentShader: skyShader.fragmentShader,
		vertexShader: skyShader.vertexShader,
		uniforms: skyUniforms,
		side: THREE.BackSide
	});

	var skyGeo = new THREE.SphereGeometry(450000, 32, 15);
	var skyMesh = new THREE.Mesh(skyGeo, skyMat);

	// Expose variables
	this.mesh = skyMesh;
	this.uniforms = skyUniforms;

	// Drive the star twinkle. Self-contained so callers don't need to plumb time in.
	var startTime = (typeof performance !== "undefined" && performance.now) ? performance.now() : Date.now();
	(function tick() {
		var now = (typeof performance !== "undefined" && performance.now) ? performance.now() : Date.now();
		skyUniforms.time.value = (now - startTime) * 0.001;
		requestAnimationFrame(tick);
	})();

};
