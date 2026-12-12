import { ChangeDetectionStrategy, Component, Input } from '@angular/core';

/**
 * Reusable loader used throughout the application.
 *
 * - `furniture`: Handmade wooden table assembly.
 * - `skeleton`: Warm, furniture-inspired placeholder blocks.
 *
 * @input type - 'furniture' | 'skeleton'
 * @input size - 'sm' | 'md' | 'lg'
 * @input message - optional accompanying text
 */
@Component({
  selector: 'app-loader',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './loader.component.html',
  styleUrl: './loader.component.scss',
})
export class LoaderComponent {
  @Input() type: 'furniture' | 'skeleton' = 'furniture';
  @Input() size: 'sm' | 'md' | 'lg' = 'md';
  @Input() message?: string;
}
