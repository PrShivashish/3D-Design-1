import WindowManager from './WindowManager.js'



const t = THREE;
let camera, scene, renderer, world;
let near, far;
let pixR = window.devicePixelRatio ? window.devicePixelRatio : 1;
let cubes = [];
let sceneOffsetTarget = {x: 0, y: 0};
let sceneOffset = {x: 0, y: 0};

let today = new Date();
today.setHours(0);
today.setMinutes(0);
today.setSeconds(0);
today.setMilliseconds(0);
today = today.getTime();

let internalTime = getTime();
let windowManager;
let initialized = false;

// Audio variables
let audioPlayer;
let isPlaying = false;

// get time in seconds since beginning of the day (so that all windows use the same time)
function getTime ()
{
	return (new Date().getTime() - today) / 1000.0;
}


if (new URLSearchParams(window.location.search).get("clear"))
{
	localStorage.clear();
}
else
{	
	// this code is essential to circumvent that some browsers preload the content of some pages before you actually hit the url
	document.addEventListener("visibilitychange", () => 
	{
		if (document.visibilityState != 'hidden' && !initialized)
		{
			init();
		}
	});

	window.onload = () => {
		if (document.visibilityState != 'hidden')
		{
			init();
		}
	};

	function init ()
	{
		initialized = true;

		// add a short timeout because window.offsetX reports wrong values before a short period 
		setTimeout(() => {
			setupScene();
			setupWindowManager();
			setupAudioControls();
			resize();
			updateWindowShape(false);
			render();
			window.addEventListener('resize', resize);
		}, 500)	
	}

	function setupAudioControls ()
	{
		audioPlayer = document.getElementById('audioPlayer');
		const playPauseBtn = document.getElementById('playPauseBtn');
		const volumeControl = document.getElementById('volumeControl');
		const volumeValue = document.getElementById('volumeValue');

		// Set initial volume
		audioPlayer.volume = 0.5;

		// Play/Pause button
		playPauseBtn.addEventListener('click', () => {
			if (isPlaying) {
				audioPlayer.pause();
				playPauseBtn.textContent = '▶️ Play Music';
				playPauseBtn.classList.remove('playing');
				isPlaying = false;
			} else {
				audioPlayer.play().catch(err => {
					console.log('Audio play failed:', err);
				});
				playPauseBtn.textContent = '⏸️ Pause Music';
				playPauseBtn.classList.add('playing');
				isPlaying = true;
			}
		});

		// Volume control
		volumeControl.addEventListener('input', (e) => {
			const volume = e.target.value / 100;
			audioPlayer.volume = volume;
			volumeValue.textContent = e.target.value;
		});

		// Auto-play on first user interaction
		document.addEventListener('click', () => {
			if (!isPlaying && audioPlayer.paused) {
				audioPlayer.play().catch(err => {
					console.log('Auto-play prevented:', err);
				});
			}
		}, { once: true });
	}

	function setupScene ()
	{
		camera = new t.OrthographicCamera(0, 0, window.innerWidth, window.innerHeight, -10000, 10000);
		
		camera.position.z = 2.5;
		near = camera.position.z - .5;
		far = camera.position.z + 0.5;

		scene = new t.Scene();
		scene.background = new t.Color(0.0);
		scene.add( camera );

		renderer = new t.WebGLRenderer({antialias: true, depthBuffer: true});
		renderer.setPixelRatio(pixR);
	    
	  	world = new t.Object3D();
		scene.add(world);

		renderer.domElement.setAttribute("id", "scene");
		document.body.appendChild( renderer.domElement );
	}

	function setupWindowManager ()
	{
		windowManager = new WindowManager();
		windowManager.setWinShapeChangeCallback(updateWindowShape);
		windowManager.setWinChangeCallback(windowsUpdated);

		// here you can add your custom metadata to each windows instance
		let metaData = {foo: "bar"};

		// this will init the windowmanager and add this window to the centralised pool of windows
		windowManager.init(metaData);

		// call update windows initially (it will later be called by the win change callback)
		windowsUpdated();
	}

	function windowsUpdated ()
	{
		updateNumberOfCubes();
	}

	function updateNumberOfCubes ()
	{
		let wins = windowManager.getWindows();

		// remove all cubes
		cubes.forEach((c) => {
			world.remove(c);
		})

		cubes = [];

		// add new cubes based on the current window setup
		for (let i = 0; i < wins.length; i++)
		{
			let win = wins[i];

			let c = new t.Color();
			c.setHSL(i * .1, 1.0, .5);

			let s = 100 + i * 50;
			let cube = new t.Mesh(new t.BoxGeometry(s, s, s), new t.MeshBasicMaterial({color: c , wireframe: true}));
			cube.position.x = win.shape.x + (win.shape.w * .5);
			cube.position.y = win.shape.y + (win.shape.h * .5);

			world.add(cube);
			cubes.push(cube);
		}
	}

	function getAudioIntensity ()
	{
		// Return a value between 0 and 1 based on whether audio is playing
		// This creates a pulsing effect when music is playing
		if (isPlaying && audioPlayer && !audioPlayer.paused) {
			return 0.5 + Math.sin(getTime() * 3) * 0.5;
		}
		return 0;
	}

	function updateWindowShape (easing = true)
	{
		// storing the actual offset in a proxy that we update against in the render function
		sceneOffsetTarget = {x: -window.screenX, y: -window.screenY};
		if (!easing) sceneOffset = sceneOffsetTarget;
	}


	function render ()
	{
		let t = getTime();

		windowManager.update();


		// calculate the new position based on the delta between current offset and new offset times a falloff value (to create the nice smoothing effect)
		let falloff = .05;
		sceneOffset.x = sceneOffset.x + ((sceneOffsetTarget.x - sceneOffset.x) * falloff);
		sceneOffset.y = sceneOffset.y + ((sceneOffsetTarget.y - sceneOffset.y) * falloff);

		// set the world position to the offset
		world.position.x = sceneOffset.x;
		world.position.y = sceneOffset.y;

		let wins = windowManager.getWindows();

		// Get audio intensity for visual effects
		let audioIntensity = getAudioIntensity();

		// loop through all our cubes and update their positions based on current window positions
		for (let i = 0; i < cubes.length; i++)
		{
			let cube = cubes[i];
			let win = wins[i];
			let _t = t;// + i * .2;

			let posTarget = {x: win.shape.x + (win.shape.w * .5), y: win.shape.y + (win.shape.h * .5)}

			cube.position.x = cube.position.x + (posTarget.x - cube.position.x) * falloff;
			cube.position.y = cube.position.y + (posTarget.y - cube.position.y) * falloff;
			
			// Add audio-reactive rotation speed
			let rotationSpeed = isPlaying ? 1.0 + audioIntensity * 0.5 : 1.0;
			cube.rotation.x = _t * .5 * rotationSpeed;
			cube.rotation.y = _t * .3 * rotationSpeed;
			
			// Add subtle scale pulsing when music is playing
			if (isPlaying) {
				let scale = 1.0 + audioIntensity * 0.1;
				cube.scale.set(scale, scale, scale);
			} else {
				cube.scale.set(1, 1, 1);
			}
		};

		renderer.render(scene, camera);
		requestAnimationFrame(render);
	}


	// resize the renderer to fit the window size
	function resize ()
	{
		let width = window.innerWidth;
		let height = window.innerHeight
		
		camera = new t.OrthographicCamera(0, width, 0, height, -10000, 10000);
		camera.updateProjectionMatrix();
		renderer.setSize( width, height );
	}
}