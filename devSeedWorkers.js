// devSeedWorkers.js
// ⚠️ DEV ONLY – REMOVE BEFORE PRODUCTION
// Seeder for local development: creates dummy workers and dummy jobs.
// Usage: open browser on http://localhost and, while signed in, run:
// import '/devSeedWorkers.js';

if (window.location.hostname === 'localhost') {
  // Auto-run seeder in dev when a user signs in. Idempotent per-user.
  (async () => {
    console.log('DEV SEEDER: initializing (localhost)');
    try {
      const { auth, db } = await import('/assets/js/core/firebase.js');
      const { onAuthStateChanged } = await import('https://www.gstatic.com/firebasejs/10.8.0/firebase-auth.js');
      const { doc, setDoc, getDoc, serverTimestamp, collection, addDoc } = await import('https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js');

      // When a user signs in locally, seed sample workers and jobs for that user.
      onAuthStateChanged(auth, async (user) => {
        if (!user) {
          console.log('DEV SEEDER: waiting for user to sign in to seed user-specific data');
          return;
        }

        const uid = user.uid;
        const markerRef = doc(db, 'dev_meta', `seeded_${uid}`);
        const markerSnap = await getDoc(markerRef);
        if (markerSnap.exists()) {
          console.log('DEV SEEDER: already seeded for user', uid);
          return;
        }

        console.log('DEV SEEDER: seeding Firestore for user', uid);
        // Seed workers collection (public test workers)
        await seedWorkersToFirestore(db, doc, setDoc, serverTimestamp);
        // Seed some jobs that belong to the current user (so dashboard shows them)
        // pass `collection` so the helper can create docs
        await seedJobsForUser(db, collection, addDoc, serverTimestamp, uid);

        // write marker so we don't seed again for same user
        await setDoc(markerRef, { seededAt: serverTimestamp(), seededFor: uid });
        console.log('DEV SEEDER: seeding complete for user', uid);
      });
    } catch (err) {
      console.error('DEV SEEDER: unexpected error', err);
    }
  })();
}

// NOTE: we no longer write to localStorage as a primary data source.
// Dev data is written to Firestore (emulator) when a user signs in locally.

async function seedWorkersToFirestore(db, docFn, setDocFn, serverTimestampFn) {
  const baseLat = 12.9716;
  const baseLng = 77.5946;
  const workers = makeWorkers();
  for (let i = 0; i < workers.length; i++) {
    const w = workers[i];
    const id = `dev-worker-${i+1}`;
    const ref = docFn(db, 'workers', id);
    // small random offset within ~0.03 degrees (~3km)
    const randLat = baseLat + (Math.random()-0.5)*0.03;
    const randLng = baseLng + (Math.random()-0.5)*0.03;
    await setDocFn(ref, {
      name: w.name,
      email: w.email,
      role: 'worker',
      skillType: w.skillType,
      skills: w.skills,
      status: 'approved',
      rating: w.rating,
      totalJobs: w.totalJobs,
      priceRange: w.priceRange,
      location: { lat: randLat, lng: randLng, address: w.location.address },
      available: true,
      createdAt: serverTimestampFn(),
      dev: true
    });
    console.log('DEV SEEDER: created worker', id);
  }
}

async function seedJobsForUser(db, collectionFn, addDocFn, serverTimestampFn, uid) {
  const jobs = makeJobs();
  for (const j of jobs) {
    await addDocFn(collectionFn(db, 'jobs'), Object.assign({ userId: uid, createdAt: serverTimestampFn(), dev: true }, j));
    console.log('DEV SEEDER: created job for user', uid, j.title);
  }
}

function makeWorkers() {
  const skilled = Array.from({length:5}).map((_,i)=>({
    name: `Skilled Worker ${i+1}`,
    email: `skilled${i+1}@test.com`,
    skillType: 'skilled',
    skills: ['electrician','plumbing','cleaning'],
    rating: 4.2 + Math.random()*0.5,
    totalJobs: 20 + Math.floor(Math.random()*50),
    priceRange: '₹300-₹500',
    location: { lat: 12.9716, lng: 77.5946, address: 'Nearby test location' }
  }));

  const nonskilled = Array.from({length:5}).map((_,i)=>({
    name: `Non-skilled Worker ${i+1}`,
    email: `nonskilled${i+1}@test.com`,
    skillType: 'non-skilled',
    skills: ['cleaning','helper'],
    rating: 3.8 + Math.random()*0.8,
    totalJobs: 5 + Math.floor(Math.random()*30),
    priceRange: '₹150-₹300',
    location: { lat: 12.9716, lng: 77.5946, address: 'Nearby test location' }
  }));

  return skilled.concat(nonskilled);
}

function makeJobs() {
  return [
    {
      title: 'House Cleaning',
      jobType: 'instant',
      mode: 'auto',
      budget: 300,
      status: 'searching',
      radiusKm: 5,
      workerType: 'non-skilled',
      location: { lat: 12.9716, lng: 77.5946, address: 'User location' }
    },
    {
      title: 'AC Repair',
      jobType: 'schedule',
      mode: 'manual',
      budget: 1200,
      status: 'scheduled',
      radiusKm: 5,
      workerType: 'skilled',
      date: new Date(Date.now()+86400000).toISOString().split('T')[0],
      time: '10:00',
      location: { lat: 12.9716, lng: 77.5946, address: 'User location' }
    },
    {
      title: 'Full-time Helper',
      jobType: 'permanent',
      mode: 'manual',
      budget: 15000,
      status: 'open',
      radiusKm: null,
      workerType: 'non-skilled',
      location: null
    }
  ];
}
