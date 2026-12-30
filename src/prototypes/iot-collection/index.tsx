/**
 * @name 物联采集
 * @mode axure
 */
import React from 'react';
import {defineHashPageRoute} from '../../common/useHashPage';
import PlatformShell from './PlatformShell';

// Make reads the literal route list to build the prototype's page selector.
const route=defineHashPageRoute([
 {id:'topology',title:'通信拓扑监测'},
 {id:'points',title:'点表配置'},
 {id:'templates',title:'通信协议管理'},
 {id:'terminals',title:'终端管理'},
 {id:'apps',title:'APP应用管理'},
 {id:'forward',title:'转发配置'},
 {id:'series',title:'时序数据查询'},
 {id:'incidents',title:'异常日志查询'},
],{defaultPageId:'topology'});

export default function IotCollection(){
 return <PlatformShell route={route}/>;
}
