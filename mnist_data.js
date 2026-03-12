// mnist_data.js — MNIST data loader from tfjs-examples/mnist
// Fetches the MNIST sprite image + binary labels from Google Storage.
// Based on: https://github.com/tensorflow/tfjs-examples/tree/master/mnist

const IMAGE_SIZE = 784;      // 28*28
const NUM_CLASSES = 10;
const NUM_DATASET_ELEMENTS = 65000;
const NUM_TRAIN_ELEMENTS = 55000;
const NUM_TEST_ELEMENTS = NUM_DATASET_ELEMENTS - NUM_TRAIN_ELEMENTS;

const MNIST_IMAGES_SPRITE_PATH = 'https://storage.googleapis.com/learnjs-data/model-builder/mnist_images.png';
const MNIST_LABELS_PATH = 'https://storage.googleapis.com/learnjs-data/model-builder/mnist_labels_uint8';

class MnistData {
    constructor() {
        this.shuffledTrainIndex = 0;
        this.shuffledTestIndex = 0;
    }

    async load() {
        // Load image as an HTMLImageElement to handle CORS safely and avoid tainted canvas errors
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.src = MNIST_IMAGES_SPRITE_PATH;

        const imgPromise = new Promise((resolve, reject) => {
            img.onload = () => resolve(img);
            img.onerror = (e) => reject(new Error('Failed to load MNIST image sprite'));
        });

        // Fetch labels
        const labelsResponse = await fetch(MNIST_LABELS_PATH);
        if (!labelsResponse.ok) throw new Error('Failed to fetch MNIST labels');

        const imgElement = await imgPromise;

        // Render the full sprite into a canvas to get pixel data
        const canvas = document.createElement('canvas');
        const numRowsPerImg = 28;
        const numColsPerImg = 28;
        const imgSpriteCols = Math.floor(imgElement.width / numColsPerImg);

        canvas.width = numColsPerImg;
        canvas.height = numRowsPerImg;
        const ctx = canvas.getContext('2d');

        this.datasetImages = new Float32Array(NUM_DATASET_ELEMENTS * IMAGE_SIZE);

        for (let i = 0; i < NUM_DATASET_ELEMENTS; i++) {
            const col = i % imgSpriteCols;
            const row = Math.floor(i / imgSpriteCols);
            ctx.drawImage(imgElement,
                col * numColsPerImg, row * numRowsPerImg,
                numColsPerImg, numRowsPerImg,
                0, 0, numColsPerImg, numRowsPerImg
            );
            const pixelData = ctx.getImageData(0, 0, numColsPerImg, numRowsPerImg).data;
            for (let j = 0; j < IMAGE_SIZE; j++) {
                // MNIST is greyscale — use just the R channel
                this.datasetImages[i * IMAGE_SIZE + j] = pixelData[j * 4] / 255;
            }
        }

        this.datasetLabels = new Uint8Array(await labelsResponse.arrayBuffer());

        // Build shuffled index arrays
        this.trainIndices = tf.util.createShuffledIndices(NUM_TRAIN_ELEMENTS);
        this.testIndices = tf.util.createShuffledIndices(NUM_TEST_ELEMENTS);
        this.trainImages = this.datasetImages.slice(0, IMAGE_SIZE * NUM_TRAIN_ELEMENTS);
        this.testImages = this.datasetImages.slice(IMAGE_SIZE * NUM_TRAIN_ELEMENTS);
        this.trainLabels = this.datasetLabels.slice(0, NUM_CLASSES * NUM_TRAIN_ELEMENTS);
        this.testLabels = this.datasetLabels.slice(NUM_CLASSES * NUM_TRAIN_ELEMENTS);
    }

    nextTrainBatch(batchSize) {
        return this._nextBatch(batchSize, [this.trainImages, this.trainLabels], () => {
            this.shuffledTrainIndex = (this.shuffledTrainIndex + 1) % this.trainIndices.length;
            return this.trainIndices[this.shuffledTrainIndex];
        });
    }

    nextTestBatch(batchSize) {
        return this._nextBatch(batchSize, [this.testImages, this.testLabels], () => {
            this.shuffledTestIndex = (this.shuffledTestIndex + 1) % this.testIndices.length;
            return this.testIndices[this.shuffledTestIndex];
        });
    }

    _nextBatch(batchSize, [data, labels], index) {
        const batchImagesArray = new Float32Array(batchSize * IMAGE_SIZE);
        const batchLabelsArray = new Uint8Array(batchSize * NUM_CLASSES);
        for (let i = 0; i < batchSize; i++) {
            const idx = index();
            const image = data.slice(idx * IMAGE_SIZE, idx * IMAGE_SIZE + IMAGE_SIZE);
            batchImagesArray.set(image, i * IMAGE_SIZE);
            const label = labels.slice(idx * NUM_CLASSES, idx * NUM_CLASSES + NUM_CLASSES);
            batchLabelsArray.set(label, i * NUM_CLASSES);
        }
        const xs = tf.tensor2d(batchImagesArray, [batchSize, IMAGE_SIZE]);
        const ys = tf.tensor2d(batchLabelsArray, [batchSize, NUM_CLASSES]);
        return { xs, ys };
    }
}
