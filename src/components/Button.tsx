import type { ButtonHTMLAttributes } from 'react'
import { Button as IrisButton } from '@hs2190.an/iris-react'
import './Button.css'

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary'
  size?: 'md' | 'lg'
}

/** 아이리스 Button. primary = Filled · Brand, secondary = Outline · Neutral */
export function Button({ variant = 'primary', size = 'md', type = 'button', ...rest }: ButtonProps) {
  return (
    <IrisButton
      variant={variant === 'primary' ? 'filled' : 'outline'}
      tone={variant === 'primary' ? 'brand' : 'neutral'}
      size={size === 'lg' ? 'l' : 'm'}
      type={type}
      {...rest}
    />
  )
}
