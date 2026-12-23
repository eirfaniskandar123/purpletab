import type { ComponentGuides } from "./types";

export const LAYOUT: ComponentGuides = {
  layout: [
    {
      h: "When to use",
      p: ["Wrap every page in it once people are logged in. It saves you the lines that each page would repeat: the styles, the scripts, the top bar and the saved message. For login and sign-up, use the [Login page layout](/components/auth-layout)."],
    },
    {
      h: "A full page",
      code: {
        title: "orders/index.blade.php",
        code: `<x-pt.layout title="Orders">
    <x-slot:nav>
        <x-pt.nav-link href="/orders">Orders</x-pt.nav-link>
        <x-pt.nav-link href="/products">Products</x-pt.nav-link>
    </x-slot:nav>

    <x-pt.page-header title="Orders">
        <x-slot:actions><x-pt.button icon="plus" href="/orders/create">New order</x-pt.button></x-slot:actions>
    </x-pt.page-header>

    <x-pt.table :headers="['Order', 'Customer', 'Total']" empty="No orders yet." />
</x-pt.layout>`,
      },
      after: "To avoid repeating the `nav` slot, make your own `components/app.blade.php` that holds this layout and your links. Your pages then use `<x-app>`.",
    },
    {
      h: "Things to change",
      list: [
        "**Bootstrap's address.** It loads from a public CDN. If you build with Vite, swap those two lines for `@vite`.",
        "**Dark mode.** Pages start light until someone presses the switch. The choice is kept in that browser only.",
        "**Your icon.** There's no favicon line. Add it in the `head` slot, or in the file itself.",
      ],
    },
  ],
  "page-header": [
    {
      h: "When to use",
      p: ["Put one at the top of every page, right after the [Breadcrumb](/components/breadcrumb) if there is one. When each page starts the same way, people find the title and the main button without looking."],
      after: "Use the same words for the title as for the link that leads here. If the menu says Orders, a page called \"Sales overview\" makes people think they took a wrong turn.",
    },
    {
      h: "An order's page",
      code: {
        title: "Blade",
        code: `<x-pt.page-header :title="'Order #' . $order->number"
    :description="'Placed ' . $order->created_at->format('j F Y') . ' by ' . $order->customer_name">
    <x-slot:actions>
        <x-pt.button variant="outline" color="secondary" icon="printer" :href="route('orders.print', $order)">Print</x-pt.button>
        <x-pt.button icon="truck" :href="route('orders.ship', $order)">Ship</x-pt.button>
    </x-slot:actions>
</x-pt.page-header>`,
      },
      after: "Keep it to two or three buttons, with the main one last. On a phone they go under the title, and more than that pushes the page down.",
    },
  ],
  "auth-layout": [
    {
      h: "When to use",
      p: ["Use it for pages with one small form and no menu: log in, sign up, forgot password, enter a code. With nothing else to click, people finish. A longer sign-up with address and payment needs a normal page with [Steps](/components/steps)."],
    },
    {
      h: "A login page",
      code: {
        title: "auth/login.blade.php",
        code: `<x-pt.auth-layout title="Log in" heading="Log in">
    <form method="POST" action="/login" class="ui-stack">
        @csrf
        <x-pt.input name="email" label="Email" type="email" autocomplete="username" required autofocus />
        <x-pt.input name="password" label="Password" type="password" autocomplete="current-password" required />
        <x-pt.checkbox name="remember" label="Keep me logged in" />
        <x-pt.button type="submit" block>Log in</x-pt.button>
    </form>
    <x-slot:footer>New here? <a href="/register">Make an account</a></x-slot:footer>
</x-pt.auth-layout>`,
      },
      after: "The two `autocomplete` values let password managers fill the form. On the sign-up page, use `new-password`, and they'll suggest a strong one.",
    },
    {
      h: "Safer messages",
      p: ["Say \"That email or password is wrong\", and never which of the two. Otherwise anyone can find out who has an account with you. Add Laravel's `throttle` to the route as well, so nobody can try thousands of passwords."],
    },
  ],
  offcanvas: [
    {
      h: "When to use",
      p: ["A side panel keeps the page in view, which suits things that change what's behind it: filters, a cart, the details of a row. It's tall and narrow, so it holds a list or a short form well, and a wide table badly."],
      table: {
        head: ["Side", "Good for"],
        rows: [
          ["`end`, on the right", "Filters, a cart, details"],
          ["`start`, on the left", "The menu on a phone"],
          ["`bottom`", "A few choices on a phone, near the thumb"],
        ],
      },
      after: "For a question that needs an answer, use a [Pop-up](/components/modal). It's harder to overlook.",
    },
    {
      h: "Filters in a panel",
      code: {
        title: "Blade",
        code: `<x-pt.button variant="outline" color="secondary" icon="funnel"
    data-bs-toggle="offcanvas" data-bs-target="#filters">Filters</x-pt.button>

<x-pt.offcanvas id="filters" title="Filters">
    <form method="GET" action="/orders" class="ui-stack">
        <x-pt.select name="status" label="Status" placeholder="Any status" :value="request('status')"
            :options="['paid' => 'Paid', 'refunded' => 'Refunded']" />
        <x-pt.date-picker name="since" label="Ordered since" :value="request('since')" />
        <x-pt.button type="submit" block>Show orders</x-pt.button>
    </form>
</x-pt.offcanvas>`,
      },
      after: "Panels hide the filters once they close. Say above the list what's on, or people think that orders are missing.",
    },
  ],
  divider: [
    {
      h: "When to use",
      p: ["Use a line between two parts that sit close together and mean different things. The version with text suits a choice, like a login form, then \"or\", then a Google button."],
      after: "Try space first. A bigger gap or a heading often separates things better, and a page with a line after each part looks like a form to fill in.",
    },
    {
      h: "Two ways in",
      code: {
        title: "Blade",
        code: `<x-pt.button type="submit" block>Log in</x-pt.button>
<x-pt.divider>or</x-pt.divider>
<x-pt.button variant="outline" color="secondary" block href="/auth/google">Continue with Google</x-pt.button>`,
      },
    },
    {
      h: "Common mistakes",
      list: [
        "**A line between list items.** The [List group](/components/list-group) and the [Table](/components/table) draw their own, so an extra one doubles it.",
        "**A heading in the line.** Screen readers read the text as part of a separator, and it's missing from their list of headings. Use a real heading when the text names what follows.",
      ],
    },
  ],
};
