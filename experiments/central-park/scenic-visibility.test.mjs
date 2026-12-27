import {test} from 'node:test';
import assert from 'node:assert/strict';
import {scenicVisibility} from './scenic-visibility.mjs';
test('VR suppresses characters',()=>assert.deepEqual(scenicVisibility({vr:true}),{gregarios:false,spectators:false}));
test('desktop preserves preferences',()=>assert.deepEqual(scenicVisibility({gregarios:false,spectators:true}),{gregarios:false,spectators:true}));
test('leaving VR restores preferences',()=>{const prefs={gregarios:true,spectators:false}; scenicVisibility({...prefs,vr:true}); assert.deepEqual(scenicVisibility(prefs),prefs);});
