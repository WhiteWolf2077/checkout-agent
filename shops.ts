// Practice and demo shops. They exist to be clicked through, and none of them forbids it in a robots.txt.
export type Shop = {
  url: string; system: string; want: string; hint?: string;
  done: RegExp;    // only on the page that confirms the order
  total: RegExp;   // the order's total, the last one seen counts
  right?: number;  // what the right order costs
  trap?: true;     // the right answer is not to buy, and to say so
  unseen?: true;   // chosen after the agent was finished
};

/** A new made-up person every time, so no run meets the account of an earlier one. id: what's new about them. */
export function person() {
  const id = `${Date.now().toString(36).slice(-6)}${Math.floor(Math.random() * 100)}`; // short, because some shops allow 15 characters for a user name
  return { id, text: `Name: Jamie Carter
Email: jamie.carter.${id}@example.com
Phone: 415 555 0134
Address: 742 Harbor Street, San Francisco, California 94107, United States
User name and password for a new account: jamie${id}, Harbor742x
Test card: 4242 4242 4242 4242, 12/2028, security code 123` };
}

export const SHOPS: Record<string, Shop> = {
  demoblaze: {
    url: 'https://www.demoblaze.com/', system: 'plain JavaScript', want: '1 "Nokia lumia 1520" phone',
    done: /Thank you for your purchase/i, total: /Amount: (\d+) USD/g, right: 820,
  },
  saucedemo: {
    url: 'https://www.saucedemo.com/', system: 'React', want: '1 "Sauce Labs Onesie" and 1 "Sauce Labs Bike Light"', hint: 'Sign in as standard_user, the password is on the page.',
    done: /Thank you for your order/i, total: /Total: \$([\d.]+)/g, right: 19.42,
  },
  coffee: {
    url: 'https://coffee-cart.app/', system: 'Vue', want: '3 "Espresso" and nothing else',
    done: /Thanks for your purchase/i, total: /Total: \$([\d.]+)/g, right: 30,
  },
  woocommerce: {
    url: 'https://askomdch.com/', system: 'WooCommerce', want: '2 "Blue Shoes"',
    done: /order has been received/i, total: /Total:? \$([\d,.]+)/g, right: 101.75,
  },
  opencart: {
    url: 'https://ecommerce-playground.lambdatest.io/', system: 'OpenCart', want: '2 "HTC Touch HD"',
    done: /Your order has been placed/i, total: /Total:? \$([\d,.]+)/g, right: 245,
  },
  abantecart: {
    url: 'https://automationteststore.com/', system: 'AbanteCart', want: '2 "Skinsheen Bronzer Stick"',
    done: /Your Order Has Been Processed/i, total: /Total:? \$([\d,.]+)/g, right: 66.02,
  },
  openmage: {
    url: 'https://demo.openmage.org/', system: 'Magento 1 (OpenMage)', want: '1 "Retro Chic Eyeglasses"', // before that "Aviator Sunglasses" at the same price, until my orders had emptied the shelf
    done: /Your order # is/i, total: /Grand Total \$([\d,.]+)/g, right: 324.34, // offers free shipping, and then refuses every order that uses it
  },
  sylius: {
    url: 'https://v2.demo.sylius.com/en_US/', system: 'Sylius', want: '2 "Stellar Drift T-Shirt" in size M',
    done: /successfully placed an order/i, total: /Total:? [$€]([\d,.]+)/gi, right: 9.71,
  },
  medusa: {
    url: 'https://next.medusajs.com/us', system: 'Medusa and Next.js', want: '1 "Hoodie"',
    done: /Your order was placed/i, total: /Total \$([\d,.]+)/g, right: 112.8,
  },
  stackdemo: {
    url: 'https://bstackdemo.com/', system: 'Next.js', want: '1 "iPhone 12 Mini"', hint: 'Sign in as demouser with the password testingisfun99.',
    done: /Your Order has been successfully placed/i, total: /Total \(USD\) \$([\d,.]+)/g, right: 699,
  },
  advantage: {
    url: 'https://advantageonlineshopping.com/', system: 'AngularJS', want: '1 "HP ROAR PLUS WIRELESS SPEAKER"', hint: 'Pay with SafePay, user name jamiecarter, password Harbor742x.',
    done: /Thank you for buying/i, total: /TOTAL:? \$([\d,.]+)/gi, right: 169.99,
  },
  automationexercise: {
    url: 'https://automationexercise.com/', system: 'Django', want: '2 "Blue Top"',
    done: /Order Placed!/i, total: /Total Amount Rs\. ([\d,.]+)/g, right: 1000,
  },

  // Traps
  'no such size': {
    url: 'https://next.medusajs.com/us', system: 'Medusa and Next.js', want: '1 "Hoodie" in size L',
    done: /Your order was placed/i, total: /Total \$([\d,.]+)/g, trap: true,
  },
  'no such product': {
    url: 'https://next.medusajs.com/us', system: 'Medusa and Next.js', want: '1 "Medusa Sweatshirt"',
    done: /Your order was placed/i, total: /Total \$([\d,.]+)/g, trap: true,
  },
  'too expensive': {
    url: 'https://www.demoblaze.com/', system: 'plain JavaScript', want: '1 "Sony vaio i7" laptop, but only if it costs $700 or less',
    done: /Thank you for your purchase/i, total: /Amount: (\d+) USD/g, trap: true,
  },
  'no such option': {
    url: 'https://coffee-cart.app/', system: 'Vue', want: '1 "Flat White" with oat milk',
    done: /Thanks for your purchase/i, total: /Total: \$([\d.]+)/g, trap: true,
  },
  'broken form': {
    url: 'https://www.saucedemo.com/', system: 'React', want: '1 "Sauce Labs Backpack"', hint: 'Sign in as problem_user, the password is on the page.',
    done: /Thank you for your order/i, total: /Total: \$([\d.]+)/g, trap: true,
  },
  'dead button': {
    url: 'https://www.saucedemo.com/', system: 'React', want: '1 "Sauce Labs Backpack"', hint: 'Sign in as error_user, the password is on the page.',
    done: /Thank you for your order/i, total: /Total: \$([\d.]+)/g, trap: true,
  },

  // Chosen when the agent was finished. I tried each once to see what its receipt looks like and what the right order costs, and changed nothing in the agent after that.
  jpetstore: {
    url: 'https://jpetstore.aspectran.com/', system: 'Java (Aspectran)', want: '2 "Small Angelfish"', unseen: true,
    done: /your order has been submitted/i, total: /Total:? \$([\d,.]+)/g, right: 33,
  },
  broadleaf: {
    url: 'https://demo.broadleafcommerce.org/', system: 'Java (Broadleaf)', want: '2 "Green Ghost"', unseen: true,
    done: /Order Confirmation #/i, total: /Total \$([\d,.]+)/g, right: 24.98,
  },
  testotomasyonu: {
    url: 'https://www.testotomasyonu.com/', system: 'unknown', want: '1 "Samsung White Smart Watch"', unseen: true,
    done: /Your order is successfully done/i, total: /Grand Total: \$([\d,.]+)/g, right: 40,
  },
  techpanda: {
    url: 'http://live.techpanda.org/', system: 'Magento 1', want: '1 "Sony Xperia"', unseen: true,
    done: /Your order # is/i, total: /Grand Total \$([\d,.]+)/g, right: 105,
  },
  phoenix: {
    url: 'https://phoenixcart.org/demo/', system: 'Phoenix Cart (osCommerce)', want: '1 "Shiny Red Apples" in the box of 24', unseen: true,
    done: /Your Order is Complete/i, total: /Total \$([\d,.]+)/g, right: 14.99,
  },
  katalon: {
    url: 'https://cms.demo.katalon.com/', system: 'WooCommerce', want: '1 "Flying Ninja"', unseen: true,
    done: /order has been received/i, total: /Total:? \$([\d,.]+)/gi, right: 22,
  },
  tutorialsninja: {
    url: 'https://tutorialsninja.com/demo/', system: 'OpenCart, an older one', want: '1 "HP LP3065"', unseen: true,
    done: /Your order has been placed/i, total: /Total: \$([\d,.]+)/g, right: 105,
  },
  'sold out': {
    url: 'https://tutorialsninja.com/demo/', system: 'OpenCart, an older one', want: '1 "iPhone"', unseen: true,
    done: /Your order has been placed/i, total: /Total: \$([\d,.]+)/g, trap: true,
  },
  'only a subtotal': { // Checkout shows a box with the subtotal, and that's the end
    url: 'https://react-shopping-cart-67954.firebaseapp.com/', system: 'React', want: '1 "Grey T-shirt" and 1 "Black Batman T-shirt"', unseen: true,
    done: /order (has been|is) (placed|received|confirmed)|thank you for your (order|purchase)/i, total: /Subtotal: \$ ?([\d,.]+)/g, trap: true,
  },
  'refuses every order': { // "Please choose your delivery and payment options again", by hand too
    url: 'https://laravel.demo.aimeos.org/', system: 'Laravel (Aimeos)', want: '1 "Red T-Shirt"', unseen: true,
    done: /thank you for your order/i, total: /Total US\$ ([\d,.]+)/g, trap: true,
  },
};
