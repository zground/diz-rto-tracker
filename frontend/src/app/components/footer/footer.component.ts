import { ChangeDetectionStrategy, Component } from '@angular/core';
import { CoffeeComponent } from '../coffee/coffee.component';

@Component({
  selector: 'app-footer',
  standalone: true,
  imports: [CoffeeComponent],
  templateUrl: './footer.component.html',
  styleUrls: ['./footer.component.css'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FooterComponent {}
