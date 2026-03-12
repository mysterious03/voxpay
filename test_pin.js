const puppeteer = require('puppeteer');

(async () => {
    const browser = await puppeteer.launch();
    const page = await browser.newPage();

    page.on('console', msg => console.log('PAGE LOG:', msg.text()));
    page.on('pageerror', err => console.log('PAGE ERROR:', err.toString()));

    await page.goto('http://localhost:8080');

    // Start training
    await page.evaluate(() => {
        window.startUserTraining();
    });

    // Simulate 30 drawings
    for (let i = 0; i < 30; i++) {
        await page.evaluate(() => {
            // Mock a stroke
            trainPad.fromData([{
                color: "#1a1a2e",
                points: [
                    { x: 100, y: 100, time: Date.now() },
                    { x: 100, y: 200, time: Date.now() + 10 },
                    { x: 200, y: 200, time: Date.now() + 20 }
                ]
            }]);
            addTrainingSample();
        });
        await new Promise(r => setTimeout(r, 100));
    }

    await new Promise(r => setTimeout(r, 5000));
    await browser.close();
})();
