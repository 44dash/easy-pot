// Plain-words help, checked against the Philips HD2616 manual.
// `setting` topics get their button-by-button pictures from cooker.js.

export const TOPICS = [
  { id: "lid", title: "Close and open the lid", group: "How to", pics: ["close", "open"], points: [
    "**To close:** put the lid on, then turn it so the arrow points at the **shut** padlock.",
    "**To open:** turn it the other way so the arrow points at the **open** padlock.",
    "It should turn easily. If it is stiff, stop. Never force it.",
    "Hot water drips off the lid. Hold a tea towel under it.",
  ] },
  { id: "pressure", title: "Pressure cook", group: "How to", setting: { mode: "pressure", program: "chicken", time: 20 }, points: [
    "Fast. Good for tough meat, stews and soups.",
    "There must be liquid in the pot, at least up to the lowest line inside.",
    "Never fill past the MAX line. For beans, rice and porridge, only half full.",
    "The timer does not start straight away. The cooker heats up first.",
    "It lets the steam out by itself at the end. You do not need to touch anything.",
  ] },
  { id: "slow", title: "Slow cook", group: "How to", setting: { mode: "slow", time: 360, level: "Low" }, points: [
    "Put it on and go out. 2 to 12 hours.",
    "**High** is about twice as fast as **Low**.",
    "Always thaw meat first. Frozen meat stays cold too long and is not safe.",
    "Keep the lid on. Each time you lift it, dinner is later.",
  ] },
  { id: "sear", title: "Fry or brown", group: "How to", setting: { mode: "sear", time: 10, level: "High" }, points: [
    "This works like a frying pan. **Leave the lid off.**",
    "Add a little oil first.",
    "Use the plastic spoon that came with it. Metal scratches the pot.",
    "The cooker beeps and stops when the time is up.",
  ] },
  { id: "steam", title: "Steam vegetables or fish", group: "How to", setting: { mode: "steam", time: 5 }, points: [
    "Pour in water. Keep it below the rack, and no higher than the 2 line.",
    "Put the rack in, then the food on top.",
    "Close and lock the lid.",
  ] },
  { id: "rice", title: "Cook rice", group: "How to", setting: { mode: "pressure", program: "rice" }, points: [
    "Use the small cup that came with the cooker. Rinse the rice.",
    "2 cups of rice: fill with water to the **2** line. 3 cups: to the **3** line.",
    "The time is fixed. The cooker knows.",
  ] },
  { id: "reheat", title: "Warm up leftovers", group: "How to", setting: { mode: "reheat" }, points: [
    "Break up the food so it is not one lump.",
    "Splash in a little water so it does not dry out.",
    "Close the lid. Make sure it is steaming hot before you eat.",
  ] },
  { id: "add", title: "Add food part way through", group: "How to", setting: null, press: "addfood", points: [
    "Hold down the **pot with a plus** button for 3 seconds. It beeps and lets the steam out.",
    "Wait until the pin on the lid drops. Then open the lid.",
    "Add the food. Close and lock the lid.",
    "Press **start** to carry on.",
    "This does not work for Rice or Porridge.",
  ] },
  { id: "later", title: "Start it later", group: "How to", setting: null, press: "delay", points: [
    "Pick your setting first. Then press the **clock** button.",
    "Turn the knob to set the hours. Push the knob in.",
    "Turn the knob to set the minutes. Push the knob in.",
    "Press **start**. The cooker waits that long, then starts cooking.",
    "Do not leave meat, chicken, fish or milk sitting for hours. It can go off.",
  ] },
  { id: "clean", title: "Clean it", group: "How to", points: [
    "Unplug it. Let it cool down.",
    "Wash the pot and the rack in warm soapy water with a soft sponge.",
    "The steam cover and the rubber ring inside the lid come off. Wash them too.",
    "Wipe the lid and the outside with a damp cloth. **Never** put the cooker or lid in water or the dishwasher.",
    "Stand the lid up for 5 minutes to drain. Dry everything before you put it back together.",
  ] },
  { id: "wontopen", title: "The lid will not open", group: "Something is wrong", pics: ["pin"], points: [
    "Look at the pin on top. If it is **up**, there is still pressure. Wait.",
    "If the pin is down and it is still stuck, leave it for 30 minutes to cool.",
    "Then gently turn the lid back and forth. Never force it.",
  ] },
  { id: "wontclose", title: "The lid will not close", group: "Something is wrong", points: [
    "Check the rubber ring inside the lid is pushed in all the way around.",
    "Check the pin on top is down.",
    "Sit the lid flat, then turn it to the shut padlock.",
  ] },
  { id: "leak", title: "Steam comes out the side", group: "Something is wrong", points: [
    "A puff from the **top** is normal.",
    "Steam from the **side** means the lid is not sealed. Press the back arrow to stop. Let it cool.",
    "Check the rubber ring is clean and pushed in all the way around.",
    "Check the arrow points at the shut padlock.",
  ] },
  { id: "raw", title: "Food is not cooked", group: "Something is wrong", points: [
    "Close the lid and cook it for 5 to 10 minutes more.",
    "Next time, cut the meat smaller.",
    "Check nothing is stuck under the pot.",
  ] },
  { id: "errors", title: "The screen says E and a number", group: "Something is wrong", points: [
    "**E3:** too hot. Unplug it and let it cool. Check the pot sits flat.",
    "**E5:** unplug it. Let it cool until the pin drops. Open the lid, then plug it back in. For frying, leave the lid off.",
    "**E1, E2 or E4:** it needs fixing. Stop using it. Call Philips. It has a 2 year warranty.",
  ] },
];

export const PARTS = {
  pressure: ["Pressure cook", "Fast cooking for stews, meat and soup. Turn the knob to pick what you are cooking.", "pressure"],
  slow: ["Slow cook", "Put it on and leave it. 2 to 12 hours.", "slow"],
  reheat: ["Reheat", "Warms up leftovers.", "reheat"],
  steam: ["Steam", "For vegetables and fish. Use the rack.", "steam"],
  sear: ["Sauté/Sear", "Works like a frying pan. Lid off.", "sear"],
  bake: ["Bake", "For cakes. 45 minutes unless you change it."],
  knob: ["The knob", "Turn it to choose. Push it in to say yes. If the screen is dark, push it to wake the cooker up."],
  back: ["Back arrow", "Goes back one step. While it is cooking, it stops the cooker."],
  delay: ["Clock", "Makes the cooker start later.", "later"],
  addfood: ["Add food", "Hold it for 3 seconds to open the lid part way through.", "add"],
  start: ["Start and pause", "Press it last. Nothing cooks until you press this."],
};

export const RULES = [
  "Keep hands and face away from the top of the lid. Steam burns.",
  "Only open the lid when the pin is down.",
  "Always have liquid in the pot for pressure cooking.",
  "Never fill past the MAX line.",
  "Dry the outside of the pot before it goes in.",
  "Do not move it while it is cooking.",
];
