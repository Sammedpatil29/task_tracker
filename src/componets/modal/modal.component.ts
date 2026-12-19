import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { IonIcon } from '@ionic/angular';
import { ModalService } from '../../services/modal.service';

@Component({
  selector: 'app-modal',
  imports: [CommonModule, FormsModule, IonIcon],
  templateUrl: './modal.component.html',
  styleUrl: './modal.component.css'
})
export class ModalComponent {
  frequencies = [1, 2, 3, 4, 5, 6, 7];

  constructor(public modalService: ModalService) {}

  onOverlayClick(event: MouseEvent) {
    if ((event.target as HTMLElement).classList.contains('modal-backdrop')) {
      this.modalService.handleCancel();
    }
  }
}

