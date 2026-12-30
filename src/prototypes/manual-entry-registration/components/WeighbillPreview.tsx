/**
 * 出厂磅单预览（简易 A4）
 */
import React from 'react';
import { Button, Modal, message } from './ui';
import type { ExitRecord } from '../data';

export type WeighbillData = Pick<
  ExitRecord,
  | 'serialNo'
  | 'plate'
  | 'supplier'
  | 'mine'
  | 'coalType'
  | 'net'
  | 'gross'
  | 'tare'
  | 'exitAt'
  | 'productName'
  | 'transporter'
  | 'vehicleCard'
>;

interface Props {
  open: boolean;
  data: WeighbillData | null;
  onClose: () => void;
}

const WeighbillPreview: React.FC<Props> = ({ open, data, onClose }) => {
  if (!data) return null;

  return (
    <Modal
      open={open}
      title="磅单打印预览"
      width={560}
      centered
      onCancel={onClose}
      footer={
        <div className="mer-modal-foot-actions">
          <Button onClick={onClose}>关闭</Button>
          <Button
            type="primary"
            onClick={() => {
              message.success('已发送至打印机（演示）');
              onClose();
            }}
          >
            打印
          </Button>
        </div>
      }
    >
      <div className="mer-weighbill">
        <header className="mer-weighbill-head">
          <p className="mer-weighbill-org">燃料集控平台 · 汽车衡过磅单</p>
          <h3>出厂计量磅单</h3>
          <p className="mer-weighbill-no">单据号 {data.serialNo}</p>
        </header>
        <dl className="mer-weighbill-grid">
          <div>
            <dt>车牌号码</dt>
            <dd>{data.plate}</dd>
          </div>
          <div>
            <dt>车辆卡号</dt>
            <dd>{data.vehicleCard || '—'}</dd>
          </div>
          <div>
            <dt>供应商</dt>
            <dd>{data.supplier}</dd>
          </div>
          <div>
            <dt>矿点</dt>
            <dd>{data.mine}</dd>
          </div>
          <div>
            <dt>煤种</dt>
            <dd>{data.coalType}</dd>
          </div>
          <div>
            <dt>品名</dt>
            <dd>{data.productName || '—'}</dd>
          </div>
          <div>
            <dt>运输单位</dt>
            <dd>{data.transporter || '—'}</dd>
          </div>
          <div>
            <dt>出厂时间</dt>
            <dd>{data.exitAt}</dd>
          </div>
        </dl>
        <div className="mer-weighbill-weights">
          <div>
            <span>毛重 (t)</span>
            <strong>{data.gross.toFixed(2)}</strong>
          </div>
          <div>
            <span>皮重 (t)</span>
            <strong>{data.tare.toFixed(2)}</strong>
          </div>
          <div className="is-net">
            <span>净重 (t)</span>
            <strong>{data.net.toFixed(2)}</strong>
          </div>
        </div>
        <p className="mer-weighbill-foot">本单据为原型演示预览，打印操作为模拟下发。</p>
      </div>
    </Modal>
  );
};

export default WeighbillPreview;
