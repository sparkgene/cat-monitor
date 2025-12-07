#!/usr/bin/env node
import * as cdk from 'aws-cdk-lib';
import { CatMonitorStack } from '../lib/cat-monitor-stack';

const app = new cdk.App();
new CatMonitorStack(app, 'CatMonitor', {});
