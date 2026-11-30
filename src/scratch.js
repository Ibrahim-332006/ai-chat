console.log('1: start');
setTimeout(() => console.log('4: timeout 0'), 0);
Promise.resolve().then(() => console.log('3: promise'));
console.log('2: end');

setTimeout(() => console.log('timer 1'), 0);
setImmediate(() => console.log('immediate'));
process.nextTick(() => console.log('nextTick'));
Promise.resolve().then(() => console.log('promise'));
console.log('sync');