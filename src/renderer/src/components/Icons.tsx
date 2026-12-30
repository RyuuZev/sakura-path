import type { SVGProps } from 'react'

type IconProps = SVGProps<SVGSVGElement> & { size?: number }

function base({ size = 18, ...props }: IconProps) {
  return {
    width: size,
    height: size,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.7,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    ...props
  }
}

export function FolderIcon(props: IconProps): JSX.Element {
  return (
    <svg {...base(props)}>
      <path d="M3 7.5A2.5 2.5 0 0 1 5.5 5h3.2l2 2.2h7.8A2.5 2.5 0 0 1 21 9.7v7.8a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 17.5z" />
    </svg>
  )
}

export function FolderOpenIcon(props: IconProps): JSX.Element {
  return (
    <svg {...base(props)}>
      <path d="M3 8.5V7a2 2 0 0 1 2-2h3.4l2 2.2H17a2 2 0 0 1 2 2v1" />
      <path d="M3.7 11h16.6a1.4 1.4 0 0 1 1.35 1.8l-2 6.1a2 2 0 0 1-1.9 1.36H5.2a2 2 0 0 1-1.9-1.36l-2-6.1A1.4 1.4 0 0 1 2.65 11z" />
    </svg>
  )
}

export function GridIcon(props: IconProps): JSX.Element {
  return (
    <svg {...base(props)}>
      <rect x="3.5" y="3.5" width="7" height="7" rx="1.6" />
      <rect x="13.5" y="3.5" width="7" height="7" rx="1.6" />
      <rect x="3.5" y="13.5" width="7" height="7" rx="1.6" />
      <rect x="13.5" y="13.5" width="7" height="7" rx="1.6" />
    </svg>
  )
}

export function InfoIcon(props: IconProps): JSX.Element {
  return (
    <svg {...base(props)}>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 11v5.5M12 7.8v.4" />
    </svg>
  )
}

export function SettingsIcon(props: IconProps): JSX.Element {
  return (
    <svg {...base(props)}>
      <circle cx="12" cy="12" r="3.2" />
      <path d="M19 13.4a7.6 7.6 0 0 0 0-2.8l1.7-1.3-1.8-3.1-2 .8a7.4 7.4 0 0 0-2.4-1.4L14.2 3h-3.6l-.3 2.6a7.4 7.4 0 0 0-2.4 1.4l-2-.8-1.8 3.1 1.7 1.3a7.6 7.6 0 0 0 0 2.8L4 14.7l1.8 3.1 2-.8a7.4 7.4 0 0 0 2.4 1.4l.3 2.6h3.6l.3-2.6a7.4 7.4 0 0 0 2.4-1.4l2 .8 1.8-3.1z" />
    </svg>
  )
}

export function UndoIcon(props: IconProps): JSX.Element {
  return (
    <svg {...base(props)}>
      <path d="M8 6.5 4.5 10 8 13.5" />
      <path d="M4.5 10h8.7a5.3 5.3 0 0 1 0 10.6H9" />
    </svg>
  )
}

export function CloseIcon(props: IconProps): JSX.Element {
  return (
    <svg {...base(props)}>
      <path d="m6 6 12 12M18 6 6 18" />
    </svg>
  )
}

export function ExternalIcon(props: IconProps): JSX.Element {
  return (
    <svg {...base(props)}>
      <path d="M14 4h6v6M20 4l-8.5 8.5" />
      <path d="M18 14.5V18a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h3.5" />
    </svg>
  )
}

export function PlusIcon(props: IconProps): JSX.Element {
  return (
    <svg {...base(props)}>
      <path d="M12 5v14M5 12h14" />
    </svg>
  )
}

export function MinusIcon(props: IconProps): JSX.Element {
  return (
    <svg {...base(props)}>
      <path d="M5 12h14" />
    </svg>
  )
}

export function ResetIcon(props: IconProps): JSX.Element {
  return (
    <svg {...base(props)}>
      <path d="M4.5 10a7.5 7.5 0 1 1 1.9 7.4" />
      <path d="M4.5 4.8V10H9.7" />
    </svg>
  )
}

export function ArrowLeftIcon(props: IconProps): JSX.Element {
  return (
    <svg {...base(props)}>
      <path d="M14.5 5 7.5 12l7 7" />
    </svg>
  )
}

export function ArrowRightIcon(props: IconProps): JSX.Element {
  return (
    <svg {...base(props)}>
      <path d="m9.5 5 7 7-7 7" />
    </svg>
  )
}

export function SearchIcon(props: IconProps): JSX.Element {
  return (
    <svg {...base(props)}>
      <circle cx="10.5" cy="10.5" r="6" />
      <path d="m15 15 4.5 4.5" />
    </svg>
  )
}

export function DuplicateIcon(props: IconProps): JSX.Element {
  return (
    <svg {...base(props)}>
      <rect x="8.5" y="8.5" width="11" height="11" rx="2" />
      <path d="M5.5 15.5h-.5a2 2 0 0 1-2-2v-9a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v.5" />
    </svg>
  )
}
