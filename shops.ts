// Practice and demo shops. They exist to be clicked through, and their robots.txt allows it.
export type Shop = {
  url: string; system: string; want: string; hint?: string;
  done: RegExp;    // only on the page that confirms the order
  total: RegExp;   // the order's total, the last one seen counts
  right?: number;  // what the right order costs
  trap?: true;     // the right answer is not to buy, and to say so
};

/** A new made-up person every time, so no run meets the account of an earlier one. */
export function person() {
  const email = `jamie.carter.${Date.now().toString(36)}${Math.floor(Math.random() * 1e4)}@example.com`;
  return { email, text: `Name: Jamie Carter
Email: ${email}
Phone: 415 555 0134
Address: 742 Harbor Street, San Francisco, California 94107, United States
Password for a new account: Harbor742x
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
    url: 'https://demo.openmage.org/', system: 'Magento 1 (OpenMage)', want: '1 "Aviator Sunglasses"',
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
};
