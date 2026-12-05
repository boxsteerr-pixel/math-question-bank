importScripts('./releases/v72/js/version.js');

const config = self.MATH_PWA_VERSION;
const CACHE = config.cacheVersion;
const CACHE_PREFIX = 'grade7-math-v';
const scope = self.registration.scope;
const assets = [
  "./",
  "./index.html",
  "./parent.html",
  "./question-preview.html",
  "./manifest.json",
  "./releases/v72/css/style.css",
  "./releases/v72/js/app.js",
  "./releases/v72/js/ui.js",
  "./releases/v72/js/dashboardCharts.js",
  "./releases/v72/js/repeatedErrors.js",
  "./releases/v72/js/attemptPolicy.js",
  "./releases/v72/js/backup.js",
  "./releases/v72/js/choice.js",
  "./releases/v72/js/choiceShuffleReview.js",
  "./releases/v72/js/coverage.js",
  "./releases/v72/js/db.js",
  "./releases/v72/js/factorizedForm.js",
  "./releases/v72/js/formatMath.js",
  "./releases/v72/js/formulaDisplayOverrides.js",
  "./releases/v72/js/knowledgePoints.js",
  "./releases/v72/js/learningLoop.js",
  "./releases/v72/js/parentDashboard.js",
  "./releases/v72/js/questionBankFix.js",
  "./releases/v72/js/questionEngine.js",
  "./releases/v72/js/questionPreview.js",
  "./releases/v72/js/rationalExpression.js",
  "./releases/v72/js/scoring.js",
  "./releases/v72/js/scoringPolicy.js",
  "./releases/v72/js/statistics.js",
  "./releases/v72/js/updateManager.js",
  "./releases/v72/js/version.js",
  "./releases/v72/js/wrongQuestions.js",
  "./releases/v72/data/questions.json",
  "./releases/v72/data/explanations.json",
  "./releases/v72/data/original-explanations.json",
  "./releases/v72/data/original-images/Q0369-1.png",
  "./releases/v72/data/original-images/Q0370-1.png",
  "./releases/v72/data/original-images/Q0371-1.png",
  "./releases/v72/data/original-images/Q0372-1.png",
  "./releases/v72/data/original-images/Q0372-2.png",
  "./releases/v72/data/original-images/Q0373-1.png",
  "./releases/v72/data/original-images/Q0373-2.png",
  "./releases/v72/data/original-images/Q0374-1.png",
  "./releases/v72/data/original-images/Q0375-1.png",
  "./releases/v72/data/original-images/Q0376-1.png",
  "./releases/v72/data/original-images/Q0377-1.png",
  "./releases/v72/data/original-images/Q0378-1.png",
  "./releases/v72/data/original-images/Q0379-1.png",
  "./releases/v72/data/original-images/Q0380-1.png",
  "./releases/v72/data/original-images/Q0380-2.png",
  "./releases/v72/data/original-images/Q0381-1.png",
  "./releases/v72/data/original-images/Q0382-1.png",
  "./releases/v72/data/original-images/Q0383-1.png",
  "./releases/v72/data/original-images/Q0384-1.png",
  "./releases/v72/data/original-images/Q0385-1.png",
  "./releases/v72/data/original-images/Q0386-1.png",
  "./releases/v72/data/original-images/Q0387-1.png",
  "./releases/v72/data/original-images/Q0387-2.png",
  "./releases/v72/data/original-images/Q0388-1.png",
  "./releases/v72/data/original-images/Q0388-2.png",
  "./releases/v72/data/original-images/Q0389-1.png",
  "./releases/v72/data/original-images/Q0390-1.png",
  "./releases/v72/data/original-images/Q0390-2.png",
  "./releases/v72/data/original-images/Q0391-1.png",
  "./releases/v72/data/original-images/Q0392-1.png",
  "./releases/v72/data/original-images/Q0392-2.png",
  "./releases/v72/data/original-images/Q0393-1.png",
  "./releases/v72/data/original-images/Q0394-1.png",
  "./releases/v72/data/original-images/Q0395-1.png",
  "./releases/v72/data/original-images/Q0395-2.png",
  "./releases/v72/data/original-images/Q0396-1.png",
  "./releases/v72/data/original-images/Q0397-1.png",
  "./releases/v72/data/original-images/Q0397-2.png",
  "./releases/v72/data/original-images/Q0398-1.png",
  "./releases/v72/data/original-images/Q0399-1.png",
  "./releases/v72/data/original-images/Q0400-1.png",
  "./releases/v72/data/original-images/Q0401-1.png",
  "./releases/v72/data/original-images/Q0402-1.png",
  "./releases/v72/data/original-images/Q0402-2.png",
  "./releases/v72/data/original-images/Q0403-1.png",
  "./releases/v72/data/original-images/Q0404-1.png",
  "./releases/v72/data/original-images/Q0405-1.png",
  "./releases/v72/data/original-images/Q0407-1.png",
  "./releases/v72/data/original-images/Q0408-1.png",
  "./releases/v72/data/original-images/Q0411-1.png",
  "./releases/v72/data/original-images/Q0412-1.png",
  "./releases/v72/data/original-images/Q0413-1.png",
  "./releases/v72/data/original-images/Q0163-v071-1.png",
  "./releases/v72/data/original-images/Q0164-v071-1.png",
  "./releases/v72/data/original-images/Q0165-v071-1.png",
  "./releases/v72/data/original-images/Q0166-v071-1.png",
  "./releases/v72/data/original-images/Q0167-v071-1.png",
  "./releases/v72/data/original-images/Q0167-v071-2.png",
  "./releases/v72/data/original-images/Q0204-v071-1.png",
  "./releases/v72/data/original-images/Q0287-v071-1.png",
  "./releases/v72/data/original-images/Q0340-v071-1.png",
  "./releases/v72/data/original-images/Q0361-v071-1.png",
  "./releases/v72/data/original-images/Q0363-v071-1.png",
  "./releases/v72/data/original-images/Q0364-v071-1.png",
  "./releases/v72/data/original-images/Q0365-v071-1.png",
  "./releases/v72/data/original-images/Q0366-v071-1.png",
  "./releases/v72/data/original-images/Q0367-v071-1.png",
  "./releases/v72/data/original-images/Q0368-v071-1.png",
  "./releases/v72/js/explanations.js",
  "./releases/v72/icons/app-icon.svg",
  "./releases/v72/icons/apple-touch-icon.png"
].map(path => new URL(path, scope).href);
const RELEASE_HASHES = {"":{"size":4777,"sha256":"3d9ddd8aae1bf1331029281b69dff2452c3506c42a81e584ae07a79fe3f8faf0"},"index.html":{"size":4777,"sha256":"3d9ddd8aae1bf1331029281b69dff2452c3506c42a81e584ae07a79fe3f8faf0"},"parent.html":{"size":1977,"sha256":"764c20ecf041ce80c7cf3e1d5f88c3606f35ed96c67f1829f463f01399c60684"},"question-preview.html":{"size":3289,"sha256":"15cbd431952952ca0b99e06224f56a8669ae549519c373ab3fe6fab8c01491fe"},"manifest.json":{"size":317,"sha256":"2c89ff7fd67797e0182e47d80b89d8b10b58b7713d912839bd091fc80d772e59"},"releases/v72/css/style.css":{"size":18249,"sha256":"f985c1af8ec5c40ced2ced8cf73dd850e51f92891ebd7ee46efd5d2214dcacdf"},"releases/v72/js/app.js":{"size":62879,"sha256":"803875fae3bd5024e3e8a7b3557eae30c0406444a592eb2e0bdbeab1d80e2aec"},"releases/v72/js/ui.js":{"size":5432,"sha256":"aaaa7d26cf66aa46ffab53ccc7873776eb9e98fdea2982c01e152a873ca8f98f"},"releases/v72/js/dashboardCharts.js":{"size":25821,"sha256":"9b4152455a0694b9f46a8f5c736cf48362c7f3286350ff64d6cc2978968b0ad1"},"releases/v72/js/repeatedErrors.js":{"size":12244,"sha256":"492e80f36fd52d19a44b3de1c1a1c19c8046e8ae85d4698f7a92994a1d36e4d9"},"releases/v72/js/attemptPolicy.js":{"size":1420,"sha256":"907f7b254cb487551a0f8c54f281e1bcdf2e78f0a2385a2efce1c9b5d5cdf7ce"},"releases/v72/js/backup.js":{"size":13149,"sha256":"ae4f806a82669525008522eafdf31e02c99d17d21dd20d8933c0fa4ba207243a"},"releases/v72/js/choice.js":{"size":2997,"sha256":"9630ffe34ae8ff62d840d99e6200a66eb3ce59c0ccc309ee2c87f9936d241707"},"releases/v72/js/choiceShuffleReview.js":{"size":7409,"sha256":"8ae760580cdba46efea845b6d18c665e7407e87268dfc14c05dc7baddf095bf0"},"releases/v72/js/coverage.js":{"size":2278,"sha256":"f66c71ec5c03e17cf03218e1bf77e31aba634e5e343813e5a961b887f65bb268"},"releases/v72/js/db.js":{"size":19442,"sha256":"d2c489a77bf574a4b71cc15649b1352e080a2f47905add55eb97693bee6e3503"},"releases/v72/js/factorizedForm.js":{"size":8784,"sha256":"de67b06dd5f91c4406837a595beebb4b7666ae7eb6e0efb3066c379614cfd9a9"},"releases/v72/js/formatMath.js":{"size":9027,"sha256":"db9891dc8bbe0254016a661edaadbb6a91462956fb6e1502e472374a47ad62e1"},"releases/v72/js/formulaDisplayOverrides.js":{"size":2033,"sha256":"7ce4596f66a55046ed53ed709751113a543dba5d0b4022f2d5a2d5e56a46716d"},"releases/v72/js/knowledgePoints.js":{"size":1783,"sha256":"398fa2667d19a92f4c8dc2867b0883047292de2c07b15712dbea33f52fb2b4c7"},"releases/v72/js/learningLoop.js":{"size":6246,"sha256":"4ba7e76445523f54350ccadaad562c96e1fc76abb2325ffa0563792f4afeb4d0"},"releases/v72/js/parentDashboard.js":{"size":25277,"sha256":"676d5dd6cdb2b3cfea40889433b6259a2ede9146b2b6797643fe0cb1c1cd7a68"},"releases/v72/js/questionBankFix.js":{"size":6765,"sha256":"f1aea117acf97a5f1c2bc0020f1046e48718296dbc8bbc4ba47ee37e993fb914"},"releases/v72/js/questionEngine.js":{"size":28162,"sha256":"0c2a2e217083b58f57bf2c01fe36d5ca1986904e66370587053e69e503343dc8"},"releases/v72/js/questionPreview.js":{"size":1130,"sha256":"7db201e8b0397853a395b3fec93c0e0684c2ef7fe555608a58b7d61c885a9cb5"},"releases/v72/js/rationalExpression.js":{"size":16384,"sha256":"4e880c974d03ca3eafa3c885bd676a5d0259b7bf1ee7ee885daa4fb57edc780a"},"releases/v72/js/scoring.js":{"size":8812,"sha256":"bde1d88d4d1d76f0b3efe9709b3efe59a783be0ad9dc9d52e49592b67cd63a67"},"releases/v72/js/scoringPolicy.js":{"size":4228,"sha256":"05e7668a658e3273f62ea438cfa529bcefc884ea2c34fbe68cbe5b31e0146d33"},"releases/v72/js/statistics.js":{"size":5309,"sha256":"5f566a69ac1a5786a61639b8a7a87c184787dde10b6b2690043ef14a0517b692"},"releases/v72/js/updateManager.js":{"size":12468,"sha256":"57f64f9efc9b53786e8dbc2444498cb8105eb6e89ab8b16bb22bc972e547b0ff"},"releases/v72/js/version.js":{"size":255,"sha256":"8c6802ab062622c6aad468f331e0d7c96ae90db21f9e683e2ebef30ec962e0cf"},"releases/v72/js/wrongQuestions.js":{"size":1410,"sha256":"aa798441de96dff19b50f0499a1524726166db4ef46cd9ad9fbfc9c3b3368c8c"},"releases/v72/data/questions.json":{"size":584655,"sha256":"7d70c6f5af52a6289a0e58b7c861cf4972abdde1032ff9a8391e87d953ae845c"},"releases/v72/data/explanations.json":{"size":244704,"sha256":"2030e3d3d670dfb1586846370a39457c33a32daab9d22d4c29dc27ef03bd7bcc"},"releases/v72/data/original-explanations.json":{"size":60176,"sha256":"9a5e08ad91804bdfce0b966cf16b243b899ab0638ae33a5eff9e061edfeee24d"},"releases/v72/data/original-images/Q0369-1.png":{"size":33423,"sha256":"063fe95839925115e8bb3393912573340c1761031690a4594caeac7eb474f74e"},"releases/v72/data/original-images/Q0370-1.png":{"size":20359,"sha256":"9f8b94e14df911ad96ca62322e0cec8369092e172ba25499091b4b9386a8b93d"},"releases/v72/data/original-images/Q0371-1.png":{"size":24193,"sha256":"ec2cd914a2db3ffd7aa7ade511ff1abedfe6b343e548dead4a8ce09786167635"},"releases/v72/data/original-images/Q0372-1.png":{"size":14136,"sha256":"d1d31e2ac40c11bf1d190beab9672b5f61493cd4549931011a88af232d2e2dfc"},"releases/v72/data/original-images/Q0372-2.png":{"size":57991,"sha256":"2d89abd8a056331ba075968b0ef11a354a635f3b12fdbecdd010c94bef5b3540"},"releases/v72/data/original-images/Q0373-1.png":{"size":15775,"sha256":"84cb138df683fb8f587a193e2fbb1c5e12061f04e08a1becaaf8f70209a4db24"},"releases/v72/data/original-images/Q0373-2.png":{"size":28276,"sha256":"5272256749ab743bcbd4f633a2b453b6f61e0d82ee666348127e3b2947120e1c"},"releases/v72/data/original-images/Q0374-1.png":{"size":46038,"sha256":"f9070d372c3d83183e40fa1a02ae738959579df76e8c0240209d74abfb844add"},"releases/v72/data/original-images/Q0375-1.png":{"size":46395,"sha256":"c0bc2540f5e4b0eb145abc474ff6a59b96365b928b5ed29270699bd9e5b0792d"},"releases/v72/data/original-images/Q0376-1.png":{"size":40994,"sha256":"06e35cb9b5028de90bec3bfeba1582692b03b200430b0ae7203fb8fc46b6eb4b"},"releases/v72/data/original-images/Q0377-1.png":{"size":44913,"sha256":"f1767bcde5a3d1776065e76e04c0e25c20fb814e11de4049e73bdb2580721822"},"releases/v72/data/original-images/Q0378-1.png":{"size":45568,"sha256":"3f1a063ba4c1670ccf0e9e96b8478e850488a13cc03721f86eb5c3bb3f602f4a"},"releases/v72/data/original-images/Q0379-1.png":{"size":48403,"sha256":"526a17d1cf049eea7aa874dbb92ad088e47fffe3aac55900db378fd49e98a718"},"releases/v72/data/original-images/Q0380-1.png":{"size":50165,"sha256":"f9c158ba37d045c5d414ae0cf40edda94a5eb59d644e97379f303350c582dc92"},"releases/v72/data/original-images/Q0380-2.png":{"size":16292,"sha256":"e4b5499a05853555c736883858bd1a047f9b7351bca35cdfe404e574876ddb59"},"releases/v72/data/original-images/Q0381-1.png":{"size":60428,"sha256":"9ef85c5b6032e27eb68d0b1baa37f6cef16cae25fa40e39eac0cfc18eceeb885"},"releases/v72/data/original-images/Q0382-1.png":{"size":66192,"sha256":"caa3203fce89dc14d7c3f3f26bf80910b1b0ab56e0522d615d487af0e7410087"},"releases/v72/data/original-images/Q0383-1.png":{"size":24406,"sha256":"d104f176a52db539fdc59bd7a31458cb317e4f0b10f29227649d1b174a117007"},"releases/v72/data/original-images/Q0384-1.png":{"size":34187,"sha256":"94d991edf0ed55312a44532d699036dc8fa8a19597e9d331c0450c35f5667c3a"},"releases/v72/data/original-images/Q0385-1.png":{"size":44674,"sha256":"9292ab565cdf55e9a09a7c4f13f1813fea0d2d165ad9ab77e0461b5087c4a285"},"releases/v72/data/original-images/Q0386-1.png":{"size":54640,"sha256":"dcf1890d1757737ff57171b0476bf139554203b52cbae9121ae4aede4408c204"},"releases/v72/data/original-images/Q0387-1.png":{"size":16926,"sha256":"ec00d60adedebb7c243324cce662e56c56153c1c888104432deb5144766a72e4"},"releases/v72/data/original-images/Q0387-2.png":{"size":48247,"sha256":"dbff483cb775c09374bb22adc22e7e6a9bc5a65f9518a61343f71ee7ab81509f"},"releases/v72/data/original-images/Q0388-1.png":{"size":16714,"sha256":"fc384745bf3c92f0b762201ba1128ea27cb2e28c5d722b548c3a270adc2ac9ca"},"releases/v72/data/original-images/Q0388-2.png":{"size":52015,"sha256":"d2f0a55c8fa31ea3d6c40cf6157a65c438c444fd3a90ef22e424fda7b5d9b928"},"releases/v72/data/original-images/Q0389-1.png":{"size":62678,"sha256":"fa66a12f36289aa6ae597527c874bbac586fed85e6175e56cf93f5d4d4628d7d"},"releases/v72/data/original-images/Q0390-1.png":{"size":45247,"sha256":"456ad04650e45541f6797757928c39745309dd3f4eb9040c78efcaf7e6225d48"},"releases/v72/data/original-images/Q0390-2.png":{"size":6895,"sha256":"2d4be4ccd44316cd9c53d456a7f49440e37c65705be3563e94314d22c335f433"},"releases/v72/data/original-images/Q0391-1.png":{"size":65286,"sha256":"f138479e3a116c49c7645f1101207390ddd5ea92cdbe52b0b8a58a769853d358"},"releases/v72/data/original-images/Q0392-1.png":{"size":72631,"sha256":"628affdea776dbf3434d84df80bc1ddf09ad858d5d9d457b5e2c81e21107a00f"},"releases/v72/data/original-images/Q0392-2.png":{"size":9239,"sha256":"469d2718d3c6f8dad1c87b23d9061bb124ef4b2cbc345705f60e473b83d4801d"},"releases/v72/data/original-images/Q0393-1.png":{"size":46971,"sha256":"6bdb09d18ffed3f93d8b50d44da44b73900494a31a2ebd892e4e4278cfa6da1b"},"releases/v72/data/original-images/Q0394-1.png":{"size":60737,"sha256":"4493ca97830f2c3077b775e1f2a1fceca68d725c16f394fe45a66c6ec297b54f"},"releases/v72/data/original-images/Q0395-1.png":{"size":97380,"sha256":"22a90cb86304e480fd199aee8db4ae5f0bc0fe1d97376f0b7a2d12d2e413fd68"},"releases/v72/data/original-images/Q0395-2.png":{"size":25952,"sha256":"bbdb21fa0940f1038f2026f1c3698e2c58a80f5d479f2c82a818998cc700044a"},"releases/v72/data/original-images/Q0396-1.png":{"size":109472,"sha256":"48da9ce534e44f5ddd88173b208c9f74f80dc989917cb063d8bdf539994ba170"},"releases/v72/data/original-images/Q0397-1.png":{"size":87433,"sha256":"6940dc4e0775b3c3441f628eeb701305d413f18ac25252ca723c56d4f80c16a2"},"releases/v72/data/original-images/Q0397-2.png":{"size":13375,"sha256":"0552beb12e5300ec9c4efe1786ceb19d7aeac4dcc3ca4208e8db3ba2acbe8163"},"releases/v72/data/original-images/Q0398-1.png":{"size":111323,"sha256":"d06cf6c82ef524b1adb67ed07f07860adab9dd8d2c5728f1b927ab3178234fbb"},"releases/v72/data/original-images/Q0399-1.png":{"size":72641,"sha256":"0ffcad5923cafb1a5ae21bc98c68a3c22f20c308866ba5a34504111fa89dbf45"},"releases/v72/data/original-images/Q0400-1.png":{"size":95201,"sha256":"07f3b3691f6a8e2c31279c234b4809d18f6f5d04bff9f523adf89be11d8dbf0b"},"releases/v72/data/original-images/Q0401-1.png":{"size":130557,"sha256":"85ad901f52d84b20ba99dc15d78b962034f70f4b52f72ccdb74c2abcc600ad59"},"releases/v72/data/original-images/Q0402-1.png":{"size":89157,"sha256":"03d1bb8c0250ea98184790de7611a6e60baaa83d2b6ff0aae8c92467be925dea"},"releases/v72/data/original-images/Q0402-2.png":{"size":15146,"sha256":"4d37cb511b2e3fac21a67f141916b13a7d407514fdb6d027ecb0ec865a05ec53"},"releases/v72/data/original-images/Q0403-1.png":{"size":90900,"sha256":"dd0664c5cd35d04dce510334f21559128170e525923053f54f3f864a1e88e5e1"},"releases/v72/data/original-images/Q0404-1.png":{"size":50687,"sha256":"f12ad468541c51d04c749d1e8d1afe940e1d9b986fd1721e3c51d1d3cc819e0b"},"releases/v72/data/original-images/Q0405-1.png":{"size":40753,"sha256":"0ab0811cb2c4b1dc7eaee9990654567f2b5bf0b0a3a107e9c35b0d35e7991936"},"releases/v72/data/original-images/Q0407-1.png":{"size":31564,"sha256":"3772b26cc12345b5cec900efe0b5c3eaeb23f355fba1ee60c578064f894842c0"},"releases/v72/data/original-images/Q0408-1.png":{"size":37483,"sha256":"44ed7d0bdcff23cc0cadbd2c1d51a4372857e68a1a7c6736dad2dd65ac0d5ca8"},"releases/v72/data/original-images/Q0411-1.png":{"size":43802,"sha256":"9436e4418af0b667a088a82ae73ee6f2dec8c5b323b00d42179b31117e35c4f6"},"releases/v72/data/original-images/Q0412-1.png":{"size":30056,"sha256":"6bf43edef4210f818444af8a18fc96c4933598e0e39806901bfeeae931970cff"},"releases/v72/data/original-images/Q0413-1.png":{"size":23785,"sha256":"6cfe1200b940c041d412f89818d925f08771371f798ffcf6413cdafa7b410f6f"},"releases/v72/data/original-images/Q0163-v071-1.png":{"size":16001,"sha256":"148f589eb492fb195aefa5a1c3d66adaf9c18fa4901c2df82c909e72263574c7"},"releases/v72/data/original-images/Q0164-v071-1.png":{"size":18246,"sha256":"098699028965b50072d18871bbd7a73449c9b385098945501ec0ccbe8856be24"},"releases/v72/data/original-images/Q0165-v071-1.png":{"size":13213,"sha256":"b7b1298f61cfe28a79cb79c0cd976242ccbfca6c424b1659d1b5b9a1ad2c18df"},"releases/v72/data/original-images/Q0166-v071-1.png":{"size":16862,"sha256":"147d80b852eaa6cc0ee173488651341a177ae029819d8fa2f39053bf87d9690f"},"releases/v72/data/original-images/Q0167-v071-1.png":{"size":11577,"sha256":"2560c0807a9c67862ef310bd3d8859f0f15518e9537a6fc961427bbf4940a7b7"},"releases/v72/data/original-images/Q0167-v071-2.png":{"size":7751,"sha256":"8e82d97ff48112ff467524beb1d52280e066d5135029b9753c100f495f108fd0"},"releases/v72/data/original-images/Q0204-v071-1.png":{"size":44488,"sha256":"4961396192ac42fa7a6d57b016345e12cc10f6b991f337341519fda07b63c287"},"releases/v72/data/original-images/Q0287-v071-1.png":{"size":145895,"sha256":"a4ae1d56972e814960f4ef8f33fbd8080859c71b0642b8904cf4f3572e5b19b7"},"releases/v72/data/original-images/Q0340-v071-1.png":{"size":174105,"sha256":"7a16d030328754d8fa876b365bacd7bfc8c18f1c9ab89afe507d8be1403c9f0c"},"releases/v72/data/original-images/Q0361-v071-1.png":{"size":165664,"sha256":"8f9756120db1edce5eb71659a5eb7bf0202cf0ed37fe9e2dc1a9a7eea0949b71"},"releases/v72/data/original-images/Q0363-v071-1.png":{"size":145895,"sha256":"a4ae1d56972e814960f4ef8f33fbd8080859c71b0642b8904cf4f3572e5b19b7"},"releases/v72/data/original-images/Q0364-v071-1.png":{"size":145895,"sha256":"a4ae1d56972e814960f4ef8f33fbd8080859c71b0642b8904cf4f3572e5b19b7"},"releases/v72/data/original-images/Q0365-v071-1.png":{"size":145895,"sha256":"a4ae1d56972e814960f4ef8f33fbd8080859c71b0642b8904cf4f3572e5b19b7"},"releases/v72/data/original-images/Q0366-v071-1.png":{"size":133975,"sha256":"7d127ae64f2efc9fe30fc957ca3bc97e382ac10cccb4cafc43877e09151f41a9"},"releases/v72/data/original-images/Q0367-v071-1.png":{"size":188137,"sha256":"cc38c97c53680c1b145586d89b6fbf97884fb578b6b94b40cd38b511589472a7"},"releases/v72/data/original-images/Q0368-v071-1.png":{"size":190778,"sha256":"9774d1f6651b8d6f28eea43d6aad45d719f4a2074ba1a6ed1fb9db0903fb9a4f"},"releases/v72/js/explanations.js":{"size":2293,"sha256":"c7cbe25cc838b85702eb14bcc345c475e13ad54752ece26d45e2dbb4be83be78"},"releases/v72/icons/app-icon.svg":{"size":309,"sha256":"5dc1f58ac77399651450290179edc3a90eee29ac7ce9e61b3bd67391307082e5"},"releases/v72/icons/apple-touch-icon.png":{"size":982,"sha256":"dcd2d04f765857eea7964a97f005fbdd71f2a037ebc29994a39d2525281d0777"}};
const assetSet = new Set(assets);
const clientPin = id => new URL('./.pwa-client/' + id, scope).href;

function releaseNumber(name) {
  if (!name.startsWith(CACHE_PREFIX)) return NaN;
  const suffix = name.slice(CACHE_PREFIX.length);
  return /^\d+$/.test(suffix) ? Number(suffix) : NaN;
}

async function precedingCache() {
  const currentVersion = releaseNumber(CACHE);
  const older = (await caches.keys())
    .filter(name => releaseNumber(name) < currentVersion)
    .sort((a, b) => releaseNumber(b) - releaseNumber(a));
  for (const name of older) {
    const cache = await caches.open(name);
    // A failed install may have created an empty cache for a skipped release.
    if (await cache.match(new URL('./index.html', scope).href)) return name;
  }
}

const progressClients = async payload => {
  const clients = await self.clients.matchAll({type:'window',includeUncontrolled:true});
  for (const client of clients) if (client.url.startsWith(scope)) client.postMessage({type:'PWA_UPDATE_PROGRESS',cacheVersion:CACHE,...payload});
};
const noticeKey = new URL('./.pwa-update/pending',scope).href;
const STAGING = CACHE+'-staging';
const progressKey = new URL('./.pwa-update/progress',scope).href;
const completionKey = new URL('./.pwa-update/complete',scope).href;
const REQUEST_TIMEOUT_MS=60000;
const MAX_ATTEMPTS=2;
let progressWrite=Promise.resolve();
const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const hash=async body=>[...new Uint8Array(await crypto.subtle.digest('SHA-256',body))].map(x=>x.toString(16).padStart(2,'0')).join('');
async function matches(response,expected){
  if(!response||!response.ok)return false;
  try{
    const body=await response.clone().arrayBuffer();
    return body.byteLength===expected.size&&await hash(body)===expected.sha256;
  }catch(error){
    console.warn('缓存资源校验失败，将重新下载',error);
    return false;
  }
}
async function saveProgress(cache,progress,phase,details={}){
  Object.assign(progress,{phase,...details,updatedAt:Date.now()});
  const snapshot={...progress};
  progressWrite=progressWrite.catch(()=>{}).then(async()=>{
    await cache.put(progressKey,new Response(JSON.stringify(snapshot),{headers:{'content-type':'application/json'}}));
    await progressClients(snapshot);
  });
  await progressWrite;
}
async function networkResource(url,expected,progress,staging){
  let lastError;
  for(let attempt=1;attempt<=MAX_ATTEMPTS;attempt++){
    const started=Date.now(),controller=new AbortController();
    let stage='request';
    const timer=setTimeout(()=>controller.abort(),REQUEST_TIMEOUT_MS);
    try{
      await saveProgress(staging,progress,attempt===1?'download':'retry',{resource:new URL(url).pathname,attempt});
      const response=await fetch(new Request(url,{cache:'reload',signal:controller.signal}));
      const requested=new URL(url),final=new URL(response.url||url);
      const html=requested.pathname.endsWith('.html')||requested.pathname.endsWith('/');
      const canonical=requested.pathname.endsWith('.html')?requested.pathname.slice(0,-5):requested.pathname;
      const type=response.headers.get('content-type')||'';
      if(!response.ok||response.type!=='basic'||final.origin!==requested.origin||
        !(final.pathname===requested.pathname||(html&&final.pathname===canonical))||
        (html&&!/^text\/html(?:\s*;|$)/i.test(type))||(!html&&response.redirected))throw Error('资源来源或响应无效');
      stage='body';
      const body=await response.arrayBuffer();
      stage='verify';
      if(body.byteLength!==expected.size||await hash(body)!==expected.sha256)throw Error('资源哈希或大小不匹配');
      if(html){
        const text=new TextDecoder().decode(body);
        const script=requested.pathname.endsWith('/parent.html')?'./releases/v72/js/parentDashboard.js':
          requested.pathname.endsWith('/question-preview.html')?'./releases/v72/js/questionPreview.js':'./releases/v72/js/app.js';
        if(!text.includes(script))throw Error('页面版本不匹配');
      }
      const headers=new Headers(response.headers);headers.delete('content-encoding');headers.delete('content-length');
      progress.network++;progress.networkBytes+=body.byteLength;
      return new Response(body,{status:response.status,statusText:response.statusText,headers});
    }catch(error){
      lastError={resource:new URL(url).pathname,stage,elapsedMs:Date.now()-started,attempt,reason:controller.signal.aborted?'请求或响应体超时':String(error.message||error)};
      console.warn('更新资源失败',lastError);
      if(attempt<MAX_ATTEMPTS){await saveProgress(staging,progress,'retry',lastError);await delay(1000*attempt)}
    }finally{clearTimeout(timer)}
  }
  throw Object.assign(Error(lastError.reason),lastError);
}
self.addEventListener('install',event=>{
  event.waitUntil((async()=>{
    const staging=await caches.open(STAGING),progress={done:0,total:assets.length,network:0,networkBytes:0,reused:0};
    const older=(await caches.keys()).filter(name=>Number.isFinite(releaseNumber(name))&&releaseNumber(name)<releaseNumber(CACHE)).sort((a,b)=>releaseNumber(b)-releaseNumber(a));
    const previous=await precedingCache();
    const sources=await Promise.all(older.map(name=>caches.open(name)));
    let next=0,failure;
    await saveProgress(staging,progress,'reuse');
    async function prepare(){
      while(!failure){
        const index=next++;if(index>=assets.length)return;
        const url=assets[index],relative=new URL(url).href.slice(scope.length),expected=RELEASE_HASHES[relative];
        try{
          if(!expected)throw Error('缺少资源校验信息');
          let response=await staging.match(url);
          if(await matches(response,expected)){progress.reused++}
          else{
            response=null;
            if(relative.startsWith('releases/v72/')){
              const suffix=relative.slice('releases/v72/'.length);
              for(let i=0;i<older.length;i++){
                const oldPath='releases/v'+releaseNumber(older[i])+'/'+suffix;
                const candidate=await sources[i].match(new URL(oldPath,scope).href);
                if(await matches(candidate,expected)){response=candidate;progress.reused++;break}
              }
            }
            if(!response)response=await networkResource(url,expected,progress,staging);
            await saveProgress(staging,progress,'write',{resource:new URL(url).pathname});
            await staging.put(url,response);
          }
          progress.done++;await saveProgress(staging,progress,'download',{resource:new URL(url).pathname});
        }catch(error){failure=error}
      }
    }
    await Promise.all(Array.from({length:3},prepare));
    if(failure)throw failure;
    await saveProgress(staging,progress,'verify',{resource:''});
    for(const url of assets)if(!await matches(await staging.match(url),RELEASE_HASHES[new URL(url).href.slice(scope.length)]))throw Error('缓存完整性校验失败：'+new URL(url).pathname);
    const cache=await caches.open(CACHE);
    for(const url of assets.filter(url=>!['','index.html'].includes(new URL(url).href.slice(scope.length)))){
      try{await cache.put(url,await staging.match(url))}catch(error){throw Error('缓存写入失败：'+new URL(url).pathname+' · '+error.message)}
    }
    if(previous)await cache.put(noticeKey,new Response(JSON.stringify({from:previous,to:CACHE}),{headers:{'content-type':'application/json'}}));
    await cache.put(completionKey,new Response('complete'));
    for(const name of ['','index.html']){const url=new URL('./'+name,scope).href;await cache.put(url,await staging.match(url))}
    await saveProgress(staging,progress,'waiting',{resource:''});
  })().catch(async error=>{
    const staging=await caches.open(STAGING);
    const prior=await staging.match(progressKey);const progress=prior?await prior.json():{done:0,total:assets.length,network:0,reused:0};
    const details={reason:String(error.message||error),resource:error.resource||'',stage:error.stage||'cache',elapsedMs:error.elapsedMs||0,attempt:error.attempt||0};
    try{await saveProgress(staging,progress,'failed',details)}catch(storageError){
      await progressClients({...progress,...details,phase:'failed'});
      console.error('无法保存更新诊断',storageError);
    }
    console.error('离线资源缓存失败',error);throw error;
  }));
});

async function applyUpdate(source, port) {
  // A new or suspended client can exist immediately after any enumeration.
  // Leave activation to the browser after every old controlled client closes.
  port.postMessage({ status: 'waiting' });
}

self.addEventListener('message', event => {
  const source = event.source;
  const port = event.ports[0];
  if (!port || source?.type !== 'window' || !source.url.startsWith(scope)) return;
  if (event.data?.type === 'GET_RELEASE') {
    port.postMessage({ appVersion: config.appVersion, cacheVersion: CACHE });
  }
  // The v34 page sends SKIP_WAITING and unconditionally reloads on takeover.
  // It must remain controlled by v34 until the browser has released all its clients.
  if (event.data?.type === 'APPLY_SAFE_UPDATE') {
    event.waitUntil(applyUpdate(source, port).catch(() => port.postMessage({ status: 'retry' })));
  }
});

async function serveStatic(event, url) {
  const ownCache = await caches.open(CACHE);
  if (event.request.mode === 'navigate') {
    // Persist the release chosen for this document before returning its HTML,
    // including when another update is about to replace this worker.
    if (event.resultingClientId) {
      await ownCache.put(clientPin(event.resultingClientId), new Response(''));
    }
    const response = await ownCache.match(url);
    // Older caches may contain followed redirects, which are invalid for navigation.
    if (response?.redirected) return new Response(await response.blob(), {status: response.status, statusText: response.statusText, headers: response.headers});
    return response ?? new Response('', { status: 503 });
  }
  if (event.clientId && !await ownCache.match(clientPin(event.clientId))) {
    const previous = await precedingCache();
    if (previous) {
      const previousCache = await caches.open(previous);
      if (await previousCache.match(clientPin(event.clientId))) {
        return await previousCache.match(url) ?? new Response('', { status: 503 });
      }
    }
  }
  return await ownCache.match(url) ?? new Response('', { status: 503 });
}

// Cache Storage here contains program files and document release markers.
self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  url.search = '';
  url.hash = '';
  const path = url.href.startsWith(scope) ? url.href.slice(scope.length) : '';
  const staticDirectory = /^(?:js|css|data|icons)\//.test(path);
  const versioned=path.match(/^releases\/(v\d+)\//);
  if(versioned){event.respondWith((async()=>{const cache=await caches.open(CACHE_PREFIX+versioned[1].slice(1));return await cache.match(url.href)??new Response('',{status:503})})());return}
  if (assetSet.has(url.href) || staticDirectory) {
    event.respondWith(serveStatic(event, url.href));
  }
});
