/**
 * resources/views/components/pt/icon.blade.php. Kept on its own so the Icons page can show it
 * without loading the whole component library.
 *
 * The drawings come from public/ui-icons.min.svg (lib/icons/sprite.ts). The size goes in a style,
 * not in width/height: ui.css gives .ui-icon a size (1.25em), and CSS always wins over the
 * width and height attributes.
 */
export const ICON_COMPONENT_SOURCE = `{{-- Icon: <x-pt.icon name="check" />. The drawings are in public/ui-icons.min.svg: pick your icons and
     download it on the Icons page (/icons). Docs: /components/icon --}}
@props([
    'name',
    'size' => null,   // any number of pixels; without it the icon follows the text
    'stroke' => 2,    // only for icon files you saved yourself; the drawings in ui-icons.min.svg have no stroke
    'color' => null,  // a theme colour (primary, success …) or your own, such as #6d28d9
    'label' => null,  // read out by screen readers; without it the icon is hidden from them
])
@php
    $px = is_numeric($size) ? $size . 'px' : $size;
    $own = $color && (str_starts_with($color, '#') || str_contains($color, '('));
    $style = implode(' ', array_filter([
        $size ? "width: {$px}; height: {$px};" : null,
        $own ? "color: {$color};" : null,
    ]));

    // Icons you saved one file each, in resources/views/icons, still work.
    $saved = is_file(resource_path("views/icons/{$name}.blade.php"));
    // The file's date goes in the address, so a browser fetches it again after you add icons.
    $file = public_path('ui-icons.min.svg');
    $version = is_file($file) ? '?v=' . filemtime($file) : '';
    // Only the path: a browser won't draw an icon from a file on another site.
    $href = parse_url(asset('ui-icons.min.svg'), PHP_URL_PATH) . $version . '#ui-i-' . $name;
@endphp

<svg {{ $attributes->class(['ui-icon', "ui-text-{$color}" => $color && ! $own])->merge($style ? ['style' => $style] : []) }}
    @if ($saved) viewBox="0 0 24 24" @endif
    fill="none" stroke="currentColor" stroke-width="{{ $stroke }}" stroke-linecap="round" stroke-linejoin="round"
    @if ($label) role="img" aria-label="{{ $label }}" @else aria-hidden="true" @endif>
    @if ($saved)
        @include("icons.{$name}")
    @else
        <use href="{{ $href }}"></use>
    @endif
</svg>
`;
